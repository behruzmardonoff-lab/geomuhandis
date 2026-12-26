import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  formatMoney,
  getRigSlotCost,
  MAX_RIG_SLOTS,
  MINE_CONFIGS,
} from '../game/state';
import type { ExplorationState, MineType } from '../game/types';
import {
  applyUpgradeVisualTier,
  createDashedZoneGroup,
  createEmptySlotPad,
} from './builders/shared';

export interface KonSceneProps {
  rigSlots: number;
  rigLevel: number;
  markingLevel: number;
  workerCount: number;
  truckCount: number;
  boostActive: boolean;
  rawCoreQueue: number;
  cash: number;
  activeMine: MineType;
  unlockedMines: MineType[];
  explorationState: ExplorationState;
  onSelectMine: (mine: MineType) => void;
  onBuyRigSlot: () => void;
  onOpenRazvedkaForMine: (mine: MineType) => void;
  onCoreBoxTagged: (screenX: number, screenY: number) => void;
  onDrillPulse?: () => void;
}

interface DrillRigUnit {
  slotIndex: number;
  root: THREE.Group;
  rigGroup: THREE.Group;
  baseBodyGroup: THREE.Group;
  emptyPadGroup: THREE.Group;
  emptyPriceMat: THREE.MeshBasicMaterial;
  lastEmptyAffordable: boolean;
  lastEmptyCostText: string;
  rotaryHead: THREE.Group;
  drillRod: THREE.Mesh;
  stabilizerGroup: THREE.Group;
  dualMastGroup: THREE.Group;
  secondaryRotaryHead: THREE.Group;
  secondaryDrillRod: THREE.Mesh;
  phase: number;
  pos: THREE.Vector3;
}

interface GeologistActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedBox: THREE.Mesh;
  isGeologist: boolean;
  phase: 'toRig' | 'collecting' | 'toBench' | 'marking' | 'toStack';
  t: number;
  speed: number;
  bobOffset: number;
  rigPos: THREE.Vector3;
  benchPos: THREE.Vector3;
  stackPos: THREE.Vector3;
}

interface QuarryTruckActor {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  cargoBoxes: THREE.Mesh[];
  mode: 'shuttle' | 'parked';
  x: number;
  phase: 'entering' | 'loading' | 'departing';
  pauseTimer: number;
  speed: number;
  loaded: boolean;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface TerraceZoneHandle {
  mine: MineType;
  root: THREE.Group;
  lockedGroup: THREE.Group;
  unlockedGroup: THREE.Group;
  activeFrame: THREE.Group;
  decalMat: THREE.MeshBasicMaterial;
  padlockBodyMat: THREE.MeshStandardMaterial;
  flagMesh: THREE.Mesh;
  lastDecalKey: string;
  worldCenter: THREE.Vector3;
}

function createDesertQuarryTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit sandstone desert floor (#c89e6e)
  ctx.fillStyle = '#c89e6e';
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Warm ochre and dusty cream patches
  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 54;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(224, 188, 138, 0.28)' : 'rgba(148, 110, 72, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine sandstone gravel speckles
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = 0.05 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.5 ? `rgba(250, 228, 192, ${a})` : `rgba(98, 69, 44, ${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle graded quarry terrace lines
  ctx.strokeStyle = 'rgba(130, 94, 58, 0.2)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(24, 380);
  ctx.quadraticCurveTo(256, 300, 490, 360);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  disposables.push(tex);
  return tex;
}

function createDirtRoadTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a47d54';
  ctx.fillRect(0, 0, w, h);

  // Compacted dust edges
  ctx.fillStyle = '#ba9368';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);

  // Dual tire ruts
  ctx.fillStyle = 'rgba(116, 84, 52, 0.42)';
  ctx.fillRect(0, 28, w, 18);
  ctx.fillRect(0, h - 46, w, 18);

  // Subtle central dusty ridge & safety dashes
  ctx.strokeStyle = 'rgba(245, 194, 78, 0.48)';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  let seed = 8813;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(240, 212, 174, 0.14)' : 'rgba(84, 58, 36, 0.14)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  disposables.push(tex);
  return tex;
}

function createEmptyRigSlotDecalTexture(
  disposables: THREE.Texture[],
  costText: string,
  affordable: boolean
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Bottom pill painted cleanly onto the quarry pad
  const pillY = size * 0.67;
  const pillH = size * 0.24;
  ctx.fillStyle = affordable ? 'rgba(12, 62, 46, 0.86)' : 'rgba(34, 28, 22, 0.82)';
  ctx.beginPath();
  ctx.roundRect(22, pillY, size - 44, pillH, 16);
  ctx.fill();

  ctx.strokeStyle = affordable ? '#6ee7b7' : '#f5b82e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(22, pillY, size - 44, pillH, 16);
  ctx.stroke();

  ctx.fillStyle = affordable ? '#a7f3d0' : '#fde68a';
  ctx.font = '800 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(costText, size / 2, pillY + pillH / 2 + 2);

  // Subtle top label
  ctx.fillStyle = affordable ? '#d1fae5' : '#fef3c7';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('BURG‘U +', size / 2, size * 0.2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createLockedTerraceDecalTexture(
  disposables: THREE.Texture[],
  mineLabel: string,
  subText: string,
  accentHex: string,
  highlight: boolean
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Crisp dashed survey perimeter painted flat on terrace floor
  ctx.strokeStyle = highlight ? 'rgba(110, 231, 183, 0.85)' : 'rgba(245, 198, 92, 0.65)';
  ctx.lineWidth = 10;
  ctx.setLineDash([24, 16]);
  ctx.beginPath();
  ctx.roundRect(22, 22, size - 44, size - 44, 38);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top mine title painted onto stone pad
  ctx.fillStyle = accentHex;
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mineLabel.toUpperCase(), size / 2, 92);

  // Bottom Razvedka / Price badge painted cleanly onto floor
  const pillY = 342;
  const pillH = 108;
  ctx.fillStyle = highlight ? 'rgba(6, 78, 59, 0.88)' : 'rgba(30, 24, 18, 0.84)';
  ctx.beginPath();
  ctx.roundRect(44, pillY, size - 88, pillH, 26);
  ctx.fill();

  ctx.strokeStyle = highlight ? '#6ee7b7' : '#f5b82e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(44, pillY, size - 88, pillH, 26);
  ctx.stroke();

  ctx.fillStyle = highlight ? '#a7f3d0' : '#fde68a';
  ctx.font = '800 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(subText, size / 2, pillY + pillH / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createMineFloorPlaqueTexture(
  disposables: THREE.Texture[],
  label: string,
  accentHex: string
): THREE.CanvasTexture {
  const w = 256;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(42, 32, 22, 0.86)';
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 22);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 22);
  ctx.stroke();

  ctx.fillStyle = '#fef6e4';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createGeoMapBoardTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(0, 0, w, h);

  // Geological strata contour lines
  const layers = [
    { y: 28, h: 24, c: '#d8b484' },
    { y: 52, h: 30, c: '#b88b5a' },
    { y: 82, h: 24, c: '#f5b82e' },
    { y: 106, h: 34, c: '#7a6858' },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.c;
    ctx.fillRect(14, l.y, w - 28, l.h);
  }
  ctx.strokeStyle = '#3b434f';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Drill hole marker lines
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 3;
  for (const bx of [68, 128, 186]) {
    ctx.beginPath();
    ctx.moveTo(bx, 18);
    ctx.lineTo(bx, 134);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createRoadSignTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d3748';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f5b82e';
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAJMUA →', w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createDrillRigUnit(
  slotIndex: number,
  mats: {
    yellow: THREE.Material;
    steel: THREE.Material;
    gunmetal: THREE.Material;
    tread: THREE.Material;
    chrome: THREE.Material;
    gold: THREE.Material;
    ledCyan: THREE.Material;
  },
  pos: THREE.Vector3,
  disposables: THREE.Texture[],
  initCostText: string,
  initAffordable: boolean
): DrillRigUnit {
  const root = new THREE.Group();
  root.position.copy(pos);

  // Always-visible yellow-dashed slot outline
  const dashed = createDashedZoneGroup(2.26, 2.26, 0xf5b82e);
  root.add(dashed);

  // --- Empty Buyable Slot Pad ---
  const emptyPadGroup = new THREE.Group();
  const emptyPad = createEmptySlotPad(2.08, 2.08, 0xf5b82e);
  emptyPad.position.y = 0.004;
  emptyPadGroup.add(emptyPad);

  const decalTex = createEmptyRigSlotDecalTexture(disposables, initCostText, initAffordable);
  const emptyPriceMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true });
  const pricePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.96), emptyPriceMat);
  pricePlane.rotation.x = -Math.PI / 2;
  pricePlane.position.y = 0.032;
  emptyPadGroup.add(pricePlane);
  root.add(emptyPadGroup);

  // --- Built Drill Rig 3D Model ---
  const rigGroup = new THREE.Group();
  const baseBodyGroup = new THREE.Group();
  rigGroup.add(baseBodyGroup);

  // Tracked crawler treads with end sprockets
  for (const tx of [-0.56, 0.56]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 1.56), mats.tread);
    tread.position.set(tx, 0.15, 0);
    tread.castShadow = true;
    tread.receiveShadow = true;
    baseBodyGroup.add(tread);

    for (const sz of [-0.62, 0.62]) {
      const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 10), mats.gunmetal);
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(tx, 0.15, sz);
      baseBodyGroup.add(sprocket);
    }
  }

  // Main yellow chassis deck + front cab/console
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.44, 1.44), mats.yellow);
  deck.position.set(0, 0.48, -0.04);
  deck.castShadow = true;
  deck.receiveShadow = true;
  baseBodyGroup.add(deck);

  const engineHood = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.78), mats.steel);
  engineHood.position.set(0, 0.94, -0.34);
  engineHood.castShadow = true;
  baseBodyGroup.add(engineHood);

  // Exhaust stack + control lever console
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.58, 8), mats.gunmetal);
  exhaust.position.set(-0.32, 1.32, -0.54);
  exhaust.castShadow = true;
  baseBodyGroup.add(exhaust);

  const controlBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.28), mats.gunmetal);
  controlBox.position.set(0.42, 0.86, 0.24);
  controlBox.castShadow = true;
  baseBodyGroup.add(controlBox);

  // Primary tall steel derrick mast in front (+Z)
  for (const mx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 3.05, 0.085), mats.steel);
    rail.position.set(mx, 1.66, 0.54);
    rail.castShadow = true;
    baseBodyGroup.add(rail);
  }
  const mastTop = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.34), mats.yellow);
  mastTop.position.set(0, 3.22, 0.54);
  mastTop.castShadow = true;
  baseBodyGroup.add(mastTop);

  for (const my of [1.05, 1.75, 2.48]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.06), mats.gunmetal);
    bar.position.set(0, my, 0.5);
    baseBodyGroup.add(bar);
  }

  // Borehole collar ring
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.12, 10), mats.gunmetal);
  collar.position.set(0, 0.06, 0.66);
  baseBodyGroup.add(collar);

  // Animated plunging rotary drive head + spinning steel drill rod
  const rotaryHead = new THREE.Group();
  rotaryHead.position.set(0, 2.2, 0.66);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), mats.yellow);
  headBox.castShadow = true;
  rotaryHead.add(headBox);
  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), mats.gunmetal);
  chuck.position.y = -0.24;
  rotaryHead.add(chuck);
  baseBodyGroup.add(rotaryHead);

  const drillRod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.38, 10), mats.chrome);
  drillRod.position.set(0, 1.18, 0.66);
  drillRod.castShadow = true;
  baseBodyGroup.add(drillRod);

  // --- Tier 1+ (Lv.3–4): Heavy Hydraulic Stabilizer Jacks + Mast Floodlight ---
  const stabilizerGroup = new THREE.Group();
  stabilizerGroup.visible = false;
  for (const [jx, jz] of [
    [-0.78, -0.58],
    [0.78, -0.58],
    [-0.78, 0.52],
    [0.78, 0.52],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 8), mats.steel);
    leg.position.set(jx, 0.28, jz);
    leg.castShadow = true;
    stabilizerGroup.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), mats.gunmetal);
    foot.position.set(jx, 0.03, jz);
    stabilizerGroup.add(foot);
  }
  const mastLed = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.1), mats.ledCyan);
  mastLed.position.set(0, 3.06, 0.72);
  stabilizerGroup.add(mastLed);
  rigGroup.add(stabilizerGroup);

  // --- Tier 2 (Lv.5+): Gold-Trimmed Dual-Mast Pro Rig Extension ---
  const dualMastGroup = new THREE.Group();
  dualMastGroup.visible = false;
  // Twin side auxiliary mast on the right (+X = 0.52) with gold pro crown bridge
  const secX = 0.52;
  for (const mx of [secX - 0.15, secX + 0.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.95, 0.075), mats.steel);
    rail.position.set(mx, 1.62, 0.54);
    rail.castShadow = true;
    dualMastGroup.add(rail);
  }
  const goldBridge = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.36), mats.gold);
  goldBridge.position.set(0.24, 3.24, 0.54);
  goldBridge.castShadow = true;
  dualMastGroup.add(goldBridge);

  for (const my of [1.15, 1.95, 2.68]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.055), mats.gold);
    brace.position.set(secX, my, 0.5);
    dualMastGroup.add(brace);
  }

  const secCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.1, 10), mats.gunmetal);
  secCollar.position.set(secX, 0.05, 0.66);
  dualMastGroup.add(secCollar);

  const secondaryRotaryHead = new THREE.Group();
  secondaryRotaryHead.position.set(secX, 1.8, 0.66);
  const secHeadBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.3), mats.gold);
  secHeadBox.castShadow = true;
  secondaryRotaryHead.add(secHeadBox);
  dualMastGroup.add(secondaryRotaryHead);

  const secondaryDrillRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 2.15, 10),
    mats.chrome
  );
  secondaryDrillRod.position.set(secX, 1.05, 0.66);
  secondaryDrillRod.castShadow = true;
  dualMastGroup.add(secondaryDrillRod);

  rigGroup.add(dualMastGroup);
  root.add(rigGroup);

  return {
    slotIndex,
    root,
    rigGroup,
    baseBodyGroup,
    emptyPadGroup,
    emptyPriceMat,
    lastEmptyAffordable: initAffordable,
    lastEmptyCostText: initCostText,
    rotaryHead,
    drillRod,
    stabilizerGroup,
    dualMastGroup,
    secondaryRotaryHead,
    secondaryDrillRod,
    phase: slotIndex * 1.45,
    pos: pos.clone(),
  };
}

function createGeologistActor(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    overalls: THREE.Material;
    vest: THREE.Material;
    boots: THREE.Material;
    oak: THREE.Material;
    clipboard: THREE.Material;
  },
  isGeologist: boolean,
  rigPos: THREE.Vector3,
  benchPos: THREE.Vector3,
  stackPos: THREE.Vector3,
  initT: number
): GeologistActor {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 6, 10), mats.overalls);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  if (isGeologist) {
    // High-vis orange field geologist vest
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.23, 0.24), mats.vest);
    vest.position.y = 0.63;
    vest.castShadow = true;
    group.add(vest);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  dome.position.y = 0.94;
  dome.castShadow = true;
  group.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.182, 0.03, 12), mats.helmet);
  brim.position.set(0, 0.935, 0.025);
  group.add(brim);

  const legGeo = new THREE.CapsuleGeometry(0.065, 0.18, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.overalls);
  leftLeg.position.set(-0.08, 0.23, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.overalls);
  rightLeg.position.set(0.08, 0.23, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.11, 0.08, 0.17);
  const lb = new THREE.Mesh(bootGeo, mats.boots);
  lb.position.set(0, -0.14, 0.03);
  leftLeg.add(lb);
  const rb = new THREE.Mesh(bootGeo, mats.boots);
  rb.position.set(0, -0.14, 0.03);
  rightLeg.add(rb);

  const armGeo = new THREE.CapsuleGeometry(0.05, 0.2, 4, 8);
  const armMat = isGeologist ? mats.vest : mats.overalls;
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.22, 0.62, 0);
  leftArm.castShadow = true;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.22, 0.62, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  if (isGeologist) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.02), mats.clipboard);
    clip.position.set(0, -0.1, 0.08);
    rightArm.add(clip);
  }

  const carriedBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.28), mats.oak);
  carriedBox.position.set(0, 0.6, 0.3);
  carriedBox.castShadow = true;
  carriedBox.visible = false;
  group.add(carriedBox);

  group.position.copy(rigPos).lerp(benchPos, initT);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    carriedBox,
    isGeologist,
    phase: initT > 0.5 ? 'toBench' : 'toRig',
    t: initT,
    speed: 1.05 + Math.random() * 0.2,
    bobOffset: Math.random() * Math.PI * 2,
    rigPos: rigPos.clone(),
    benchPos: benchPos.clone(),
    stackPos: stackPos.clone(),
  };
}

function createQuarryHaulTruck(
  mats: {
    yellow: THREE.Material;
    gunmetal: THREE.Material;
    glass: THREE.Material;
    wheel: THREE.Material;
    oak: THREE.Material;
    headlight: THREE.Material;
  },
  mode: 'shuttle' | 'parked',
  initX: number,
  roadZ: number
): QuarryTruckActor {
  const group = new THREE.Group();
  group.position.set(initX, 0, roadZ);

  // Chassis frame (oriented facing +X along the road toward Majmua)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.2, 0.96), mats.gunmetal);
  chassis.position.set(0, 0.32, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Yellow front cab (+X side)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.94), mats.yellow);
  cab.position.set(0.68, 0.76, 0);
  cab.castShadow = true;
  group.add(cab);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.88), mats.yellow);
  hood.position.set(1.06, 0.6, 0);
  hood.castShadow = true;
  group.add(hood);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.78), mats.glass);
  windshield.position.set(1.05, 0.88, 0);
  group.add(windshield);

  for (const hz of [-0.3, 0.3]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.14), mats.headlight);
    lamp.position.set(1.22, 0.56, hz);
    group.add(lamp);
  }

  // Flatbed cargo tray with side rails (-X side)
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 1.02), mats.gunmetal);
  bedBase.position.set(-0.42, 0.46, 0);
  bedBase.castShadow = true;
  group.add(bedBase);

  for (const rz of [-0.48, 0.48]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.06), mats.yellow);
    sideRail.position.set(-0.42, 0.62, rz);
    sideRail.castShadow = true;
    group.add(sideRail);
  }
  const backGate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.98), mats.yellow);
  backGate.position.set(-1.05, 0.62, 0);
  group.add(backGate);

  // Oak core boxes inside cargo bed
  const cargoBoxes: THREE.Mesh[] = [];
  const boxGeo = new THREE.BoxGeometry(0.5, 0.2, 0.36);
  const cargoCoords: [number, number, number][] = [
    [-0.68, 0.63, -0.2],
    [-0.68, 0.63, 0.2],
    [-0.14, 0.63, -0.2],
    [-0.14, 0.63, 0.2],
    [-0.42, 0.84, 0],
  ];
  for (const [cx, cy, cz] of cargoCoords) {
    const b = new THREE.Mesh(boxGeo, mats.oak);
    b.position.set(cx, cy, cz);
    b.castShadow = true;
    group.add(b);
    cargoBoxes.push(b);
  }

  // 4 rotating low-poly rubber tires
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 12);
  for (const [wx, wz] of [
    [-0.68, -0.52],
    [-0.68, 0.52],
    [0.72, -0.52],
    [0.72, 0.52],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.wheel);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  return {
    group,
    wheels,
    cargoBoxes,
    mode,
    x: initX,
    phase: mode === 'parked' ? 'loading' : 'departing',
    pauseTimer: mode === 'parked' ? 999 : 0,
    speed: 2.35 + Math.random() * 0.35,
    loaded: true,
  };
}

export function KonScene({
  rigSlots,
  rigLevel,
  markingLevel,
  workerCount,
  truckCount,
  boostActive,
  rawCoreQueue,
  cash,
  activeMine,
  unlockedMines,
  explorationState,
  onSelectMine,
  onBuyRigSlot,
  onOpenRazvedkaForMine,
  onCoreBoxTagged,
  onDrillPulse,
}: KonSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const drillLabelRef = useRef<HTMLDivElement>(null);
  const markLabelRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef({
    rigSlots,
    rigLevel,
    markingLevel,
    workerCount,
    truckCount,
    boostActive,
    rawCoreQueue,
    cash,
    activeMine,
    unlockedMines,
    explorationState,
    onSelectMine,
    onBuyRigSlot,
    onOpenRazvedkaForMine,
    onCoreBoxTagged,
    onDrillPulse,
  });
  propsRef.current = {
    rigSlots,
    rigLevel,
    markingLevel,
    workerCount,
    truckCount,
    boostActive,
    rawCoreQueue,
    cash,
    activeMine,
    unlockedMines,
    explorationState,
    onSelectMine,
    onBuyRigSlot,
    onOpenRazvedkaForMine,
    onCoreBoxTagged,
    onDrillPulse,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const disposableTextures: THREE.Texture[] = [];

    // --- Renderer Setup (Locked Visual Standard) ---
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // --- Warm Sunlit Desert Sky Backdrop ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7ec4ef');
    scene.fog = new THREE.Fog('#a3d4f0', 58, 128);

    // --- Responsive Isometric Camera & Controls ---
    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      160
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minPolarAngle = 0.44;
    controls.maxPolarAngle = 1.12;
    controls.minAzimuthAngle = -0.35;
    controls.maxAzimuthAngle = 1.38;
    controls.minDistance = 15;
    controls.maxDistance = 60;
    controls.target.set(0.25, 0.85, 0.25);

    const applyResponsiveCamera = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        // Mobile portrait 9:16 (390x844): frame all 4 slots, Razvedka terraces & haul road cleanly
        camera.fov = 44;
        camera.position.set(25.2, 23.8, 30.8);
        controls.maxDistance = 58;
      } else if (aspect < 1.1) {
        camera.fov = 37;
        camera.position.set(19.6, 17.6, 23.2);
        controls.maxDistance = 48;
      } else {
        camera.fov = 34;
        camera.position.set(19.2, 16.8, 22.4);
        controls.maxDistance = 46;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    applyResponsiveCamera();
    controls.update();

    // --- Warm Golden Desert Sun Lighting ---
    const ambientLight = new THREE.AmbientLight(0xfff1d8, 0.36);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(0xd9f0ff, 0xa87d52, 0.76);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff2d2, 1.85);
    sunLight.position.set(14, 21, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 52;
    const d = 13.5;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    // --- Procedural Matte Palette Materials ---
    const dirtTex = createDesertQuarryTexture(disposableTextures);
    const roadTex = createDirtRoadTexture(disposableTextures);
    const mapBoardTex = createGeoMapBoardTexture(disposableTextures);
    const signTex = createRoadSignTexture(disposableTextures);

    const sandPadMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94, metalness: 0.02 });
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92, metalness: 0.02 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc69b6c, roughness: 0.92, metalness: 0.02 });
    const sandstoneLightMat = new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.9, metalness: 0.02 });
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x94704c, roughness: 0.94, metalness: 0.03 });
    const cliffDarkMat = new THREE.MeshStandardMaterial({ color: 0x705439, roughness: 0.94, metalness: 0.04 });
    const lockedPadMat = new THREE.MeshStandardMaterial({ color: 0x4b4239, roughness: 0.92 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.14 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.54, metalness: 0.28 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.52, metalness: 0.32 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.25, metalness: 0.65 });
    const goldProMat = new THREE.MeshStandardMaterial({
      color: 0xf7c948,
      emissive: 0xb4690e,
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.78,
    });
    const ledCyanMat = new THREE.MeshStandardMaterial({
      color: 0x4df9d8,
      emissive: 0x10e5b8,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb87b3b, roughness: 0.78, metalness: 0.02 });
    const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x7f532b, roughness: 0.85, metalness: 0.02 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf2e6ce, roughness: 0.86, metalness: 0.02 });
    const brassTrimMat = new THREE.MeshStandardMaterial({ color: 0xd8a647, roughness: 0.42, metalness: 0.45 });
    const rockCoreMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.9 });
    const scrubMat = new THREE.MeshStandardMaterial({ color: 0x6e8e54, roughness: 0.92 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7ec4ef,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
      roughness: 0.2,
      metalness: 0.1,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8d6,
      emissive: 0xffd166,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.55 });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffcc66,
      emissive: 0xffae34,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    const selectionGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      emissive: 0xd97706,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    });
    const hitboxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    // Mine-specific ore vein/pile materials (Oltin / Mis / Temir)
    const goldOreMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.5,
    });
    const copperOreMat = new THREE.MeshStandardMaterial({
      color: 0xea7b3c,
      emissive: 0x9a3412,
      emissiveIntensity: 0.35,
      roughness: 0.36,
      metalness: 0.42,
    });
    const copperPatinaMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      roughness: 0.65,
      metalness: 0.15,
    });
    const ironOreMat = new THREE.MeshStandardMaterial({
      color: 0x7da6c7,
      emissive: 0x334155,
      emissiveIntensity: 0.32,
      roughness: 0.34,
      metalness: 0.58,
    });
    const activeOreVeinMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.48,
    });

    const geologistMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x2f75c4, roughness: 0.74 }),
      vest: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.68 }),
      boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
      oak: oakMat,
      clipboard: canopyMat,
    };

    // --- 1. Rich Open-Pit Terraced Quarry Island ---
    const padW = 16.4;
    const padD = 13.6;
    const groundSlab = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.76, padD), [
      cliffMat,
      cliffMat,
      sandPadMat,
      cliffDarkMat,
      cliffMat,
      cliffMat,
    ]);
    groundSlab.position.set(0, -0.38, 0);
    groundSlab.receiveShadow = true;
    scene.add(groundSlab);

    const bedrockLip = new THREE.Mesh(
      new THREE.BoxGeometry(padW + 0.3, 0.28, padD + 0.3),
      cliffDarkMat
    );
    bedrockLip.position.set(0, -0.9, 0);
    scene.add(bedrockLip);

    // Helper to place stepped sandstone terrace benches
    const addTerraceBlock = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      dLen: number,
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dLen), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };

    // Stepped open-pit amphitheater cliffs along back (-Z)
    addTerraceBlock(0.0, 0.48, -4.95, 16.0, 0.96, 3.4, sandstoneMat);
    addTerraceBlock(-0.1, 1.48, -5.85, 15.2, 1.15, 1.7, cliffMat);
    addTerraceBlock(-2.6, 2.55, -6.2, 6.4, 1.05, 1.0, cliffDarkMat);
    addTerraceBlock(3.2, 2.38, -6.15, 5.2, 0.92, 1.0, cliffMat);

    // Left stepped ridge framing the Mis terrace & west edge
    addTerraceBlock(-7.15, 0.5, 0.65, 1.85, 1.0, 8.6, sandstoneMat);
    addTerraceBlock(-7.6, 1.42, -1.0, 1.0, 1.05, 6.4, cliffMat);

    // Active Pit Rim Ore Veins & Mined Ore Piles along the back pit wall (dynamically tinted by activeMine)
    const veinGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const activeVeinCoords: [number, number, number][] = [
      [-3.1, 0.85, -3.22],
      [-1.1, 1.05, -3.24],
      [1.2, 0.92, -3.25],
      [3.1, 1.02, -3.22],
      [-4.6, 0.65, -0.15],
      [-4.6, 0.55, 1.5],
    ];
    for (const [vx, vy, vz] of activeVeinCoords) {
      const v = new THREE.Mesh(veinGeo, activeOreVeinMat);
      v.position.set(vx, vy, vz);
      v.scale.set(1.35, 0.85, 0.72);
      v.rotation.set(vx, vy, vz);
      v.castShadow = true;
      scene.add(v);
    }

    // Mined ore mound beside the active drill pit
    const orePileGroup = new THREE.Group();
    orePileGroup.position.set(-4.95, 0, 2.8);
    const oreBase = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.65, 7), cliffMat);
    oreBase.position.y = 0.32;
    oreBase.castShadow = true;
    oreBase.receiveShadow = true;
    orePileGroup.add(oreBase);
    for (const [nx, ny, nz, sc] of [
      [-0.32, 0.25, 0.36, 0.75],
      [0.35, 0.22, 0.24, 0.7],
      [0.05, 0.56, 0.08, 0.65],
      [-0.2, 0.4, -0.25, 0.6],
    ]) {
      const nugget = new THREE.Mesh(veinGeo, activeOreVeinMat);
      nugget.position.set(nx, ny, nz);
      nugget.scale.setScalar(sc);
      nugget.castShadow = true;
      orePileGroup.add(nugget);
    }
    scene.add(orePileGroup);

    // Permanent Gold Quartz Ridge outcrops on back-center crown (Oltin)
    for (const [gx, gy, gz] of [
      [-1.8, 2.1, -5.02],
      [0.2, 2.25, -5.05],
      [1.7, 2.05, -5.0],
    ]) {
      const gv = new THREE.Mesh(veinGeo, goldOreMat);
      gv.position.set(gx, gy, gz);
      gv.scale.set(1.25, 0.8, 0.7);
      gv.castShadow = true;
      scene.add(gv);
    }

    // Low-poly desert boulders & scrub bushes around cliff ledges
    const boulderGeo = new THREE.DodecahedronGeometry(0.38, 0);
    for (const [bx, by, bz, sc] of [
      [-7.1, 1.15, 3.8, 1.05],
      [-6.8, 2.05, -5.2, 0.9],
      [-1.4, 3.15, -6.15, 0.95],
      [4.9, 2.95, -6.1, 0.85],
      [7.3, 0.3, -0.8, 0.95],
    ]) {
      const b = new THREE.Mesh(boulderGeo, cliffDarkMat);
      b.position.set(bx, by, bz);
      b.scale.set(sc * 1.25, sc * 0.72, sc);
      b.castShadow = true;
      scene.add(b);
    }
    const bushGeo = new THREE.DodecahedronGeometry(0.24, 0);
    for (const [sx, sy, sz] of [
      [-7.0, 1.1, 2.2],
      [-4.2, 3.15, -6.1],
      [1.8, 2.15, -5.25],
      [6.9, 1.1, -4.4],
    ]) {
      const bush = new THREE.Mesh(bushGeo, scrubMat);
      bush.position.set(sx, sy, sz);
      bush.scale.set(1.25, 0.72, 1.2);
      scene.add(bush);
    }

    // --- 2. Interactive Mine & Razvedka Terraces (Oltin / Mis / Temir) ---
    // Build clickable raised terraces for Mis (upper-left) and Temir (upper-right), plus Oltin floor plaque
    const interactableHitboxes: {
      kind: 'rigSlot' | 'mineTerrace' | 'activeRig' | 'loggingBench';
      index?: number;
      mine?: MineType;
      mesh: THREE.Mesh;
    }[] = [];

    const terraceHandles: TerraceZoneHandle[] = [];

    const createSelectionFrame = (w: number, dLen: number, y: number): THREE.Group => {
      const fg = new THREE.Group();
      const t = 0.09;
      const n = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, t), selectionGoldMat);
      n.position.set(0, y, -dLen / 2);
      const s = n.clone();
      s.position.z = dLen / 2;
      const wBar = new THREE.Mesh(new THREE.BoxGeometry(t, 0.03, dLen), selectionGoldMat);
      wBar.position.set(-w / 2, y, 0);
      const eBar = wBar.clone();
      eBar.position.x = w / 2;
      fg.add(n, s, wBar, eBar);
      return fg;
    };

    const buildRazvedkaTerrace = (
      mine: 'mis' | 'temir',
      cx: number,
      cy: number,
      cz: number,
      w: number,
      dLen: number,
      oreMat: THREE.Material,
      secondaryOreMat?: THREE.Material
    ) => {
      const cfg = MINE_CONFIGS[mine];
      const root = new THREE.Group();
      root.position.set(cx, cy, cz);

      // Raised sandstone terrace deck
      const terraceBase = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, dLen), sandstoneLightMat);
      terraceBase.position.y = -0.12;
      terraceBase.castShadow = true;
      terraceBase.receiveShadow = true;
      root.add(terraceBase);

      // Sloped dirt access ramp leading down to main quarry pit
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, 1.55), sandstoneMat);
      ramp.position.set(mine === 'mis' ? w * 0.28 : -w * 0.28, -0.48, dLen * 0.5 + 0.52);
      ramp.rotation.x = 0.56;
      ramp.castShadow = true;
      ramp.receiveShadow = true;
      root.add(ramp);

      // Locked group: dark pad + floor-painted padlock/price decal + matte 3D padlock + Razvedka survey flag
      const lockedGroup = new THREE.Group();
      const darkPad = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.05, dLen - 0.16), lockedPadMat);
      darkPad.position.y = 0.025;
      darkPad.receiveShadow = true;
      lockedGroup.add(darkPad);

      const initSub = `Razvedka · ${formatMoney(cfg.directBuyCost)}`;
      const decalTex = createLockedTerraceDecalTexture(
        disposableTextures,
        cfg.label,
        initSub,
        cfg.accentHex,
        false
      );
      const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true });
      const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.34, dLen - 0.34), decalMat);
      decalPlane.rotation.x = -Math.PI / 2;
      decalPlane.position.y = 0.056;
      lockedGroup.add(decalPlane);

      // Flat matte 3D Padlock token (Phase 7 style)
      const padlockToken = new THREE.Group();
      const padlockBodyMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.52,
        metalness: 0.14,
      });
      const padBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.5), padlockBodyMat);
      padBody.position.set(0, 0.055, 0.06);
      padBody.castShadow = true;
      padlockToken.add(padBody);

      const keyhole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10),
        gunmetalMat
      );
      keyhole.position.set(0, 0.06, 0.06);
      padlockToken.add(keyhole);

      const shackle = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.048, 8, 18, Math.PI),
        padlockBodyMat
      );
      shackle.rotation.x = -Math.PI / 2;
      shackle.position.set(0, 0.055, -0.18);
      shackle.castShadow = true;
      padlockToken.add(shackle);
      padlockToken.position.set(-0.22, 0.058, -0.02);
      lockedGroup.add(padlockToken);

      // 3D Razvedka surveyor flag pole + fluttering flag
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.55, 8), steelMat);
      pole.position.set(0.86, 0.78, -0.42);
      pole.castShadow = true;
      lockedGroup.add(pole);

      const flagMat = new THREE.MeshStandardMaterial({
        color: mine === 'mis' ? 0xf97316 : 0x38bdf8,
        emissive: mine === 'mis' ? 0xc2410c : 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const flagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.03), flagMat);
      flagMesh.position.set(1.22, 1.32, -0.42);
      flagMesh.castShadow = true;
      lockedGroup.add(flagMesh);

      root.add(lockedGroup);

      // Unlocked group: rich ore mounds + mine plaque + mineral beacon
      const unlockedGroup = new THREE.Group();
      const oreMound = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.62, 7), cliffMat);
      oreMound.position.set(-0.65, 0.31, -0.35);
      oreMound.castShadow = true;
      oreMound.receiveShadow = true;
      unlockedGroup.add(oreMound);

      const veinOffsets: [number, number, number, number][] = [
        [-0.95, 0.28, -0.05, 0.95],
        [-0.32, 0.34, -0.58, 0.85],
        [-0.62, 0.62, -0.3, 0.72],
        [0.72, 0.24, -0.62, 0.88],
        [0.92, 0.2, 0.12, 0.72],
      ];
      veinOffsets.forEach(([ox, oy, oz, sc], idx) => {
        const m = new THREE.Mesh(
          veinGeo,
          secondaryOreMat && idx % 2 === 1 ? secondaryOreMat : oreMat
        );
        m.position.set(ox, oy, oz);
        m.scale.set(sc * 1.15, sc * 0.85, sc);
        m.rotation.set(ox * 2, oy * 3, oz);
        m.castShadow = true;
        unlockedGroup.add(m);
      });

      // Floor-painted unlocked mine plaque
      const plaqueTex = createMineFloorPlaqueTexture(disposableTextures, cfg.label, cfg.accentHex);
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.76),
        new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
      );
      plaque.rotation.x = -Math.PI / 2;
      plaque.position.set(0.18, 0.024, 0.72);
      unlockedGroup.add(plaque);

      // Small survey beacon pole on unlocked terrace
      const beaconPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.05, 8), steelMat);
      beaconPole.position.set(1.18, 0.52, -0.78);
      beaconPole.castShadow = true;
      unlockedGroup.add(beaconPole);
      const beaconOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), oreMat);
      beaconOrb.position.set(1.18, 1.15, -0.78);
      unlockedGroup.add(beaconOrb);

      root.add(unlockedGroup);

      // Golden selection perimeter when this mine is active
      const activeFrame = createSelectionFrame(w - 0.14, dLen - 0.14, 0.04);
      root.add(activeFrame);

      // Clickable hitbox
      const hitMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, dLen), hitboxMat);
      hitMesh.position.y = 0.7;
      root.add(hitMesh);
      interactableHitboxes.push({ kind: 'mineTerrace', mine, mesh: hitMesh });

      scene.add(root);

      terraceHandles.push({
        mine,
        root,
        lockedGroup,
        unlockedGroup,
        activeFrame,
        decalMat,
        padlockBodyMat,
        flagMesh,
        lastDecalKey: '',
        worldCenter: new THREE.Vector3(cx, cy + 0.5, cz),
      });
    };

    // Mis terrace on upper-left sandstone bench, Temir terrace on upper-right bench
    buildRazvedkaTerrace('mis', -5.45, 0.96, -4.25, 3.65, 2.65, copperOreMat, copperPatinaMat);
    buildRazvedkaTerrace('temir', 5.35, 0.96, -4.25, 3.65, 2.65, ironOreMat);

    // Clickable Oltin plaque painted cleanly on the back-center upper bench so user can tap back to Oltin
    const oltinPlaqueGroup = new THREE.Group();
    oltinPlaqueGroup.position.set(-0.05, 0.98, -4.25);
    const oltinPlaqueTex = createMineFloorPlaqueTexture(disposableTextures, 'Oltin', '#f5b82e');
    const oltinPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.82),
      new THREE.MeshBasicMaterial({ map: oltinPlaqueTex, transparent: true })
    );
    oltinPlaque.rotation.x = -Math.PI / 2;
    oltinPlaque.position.y = 0.02;
    oltinPlaqueGroup.add(oltinPlaque);
    const oltinActiveFrame = createSelectionFrame(2.15, 1.05, 0.03);
    oltinPlaqueGroup.add(oltinActiveFrame);
    const oltinHitMesh = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.4), hitboxMat);
    oltinHitMesh.position.y = 0.4;
    oltinPlaqueGroup.add(oltinHitMesh);
    interactableHitboxes.push({ kind: 'mineTerrace', mine: 'oltin', mesh: oltinHitMesh });
    scene.add(oltinPlaqueGroup);

    // --- 3. Stage 1: 4 Buyable Yellow-Dashed Drill Rig Slots (`rigSlots`) ---
    const rigSlotCoords: THREE.Vector3[] = [
      new THREE.Vector3(-3.0, 0, -1.35),
      new THREE.Vector3(-0.35, 0, -1.45),
      new THREE.Vector3(2.35, 0, -1.35),
      new THREE.Vector3(-3.0, 0, 1.45),
    ];

    const initNextSlotCost = formatMoney(getRigSlotCost(propsRef.current.rigSlots));
    const initSlotAfford = propsRef.current.cash >= getRigSlotCost(propsRef.current.rigSlots);

    const rigUnits: DrillRigUnit[] = rigSlotCoords.map((pos, idx) => {
      const unit = createDrillRigUnit(
        idx,
        {
          yellow: yellowMat,
          steel: steelMat,
          gunmetal: gunmetalMat,
          tread: treadMat,
          chrome: chromeMat,
          gold: goldProMat,
          ledCyan: ledCyanMat,
        },
        pos,
        disposableTextures,
        initNextSlotCost,
        initSlotAfford
      );
      scene.add(unit.root);

      // Hitbox for buying empty slot or tapping active rig for bounce feedback
      const slotHit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), hitboxMat);
      slotHit.position.set(pos.x, 1.2, pos.z);
      scene.add(slotHit);
      interactableHitboxes.push({ kind: 'rigSlot', index: idx, mesh: slotHit });

      return unit;
    });

    // --- 4. Stage 2: Core Logging Tent / Field Shack (`Markirovka`) ---
    const markZone = createDashedZoneGroup(3.15, 2.45, 0xf5b82e);
    markZone.position.set(0.85, 0, 1.9);
    scene.add(markZone);

    const benchGroup = new THREE.Group();
    benchGroup.position.set(0.85, 0, 1.78);

    // Wooden floor decking beneath the logging tent
    const tentDeck = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.08, 1.98), darkOakMat);
    tentDeck.position.y = 0.04;
    tentDeck.receiveShadow = true;
    benchGroup.add(tentDeck);

    // 4 steel corner posts
    for (const [px, pz] of [
      [-1.22, -0.84],
      [1.22, -0.84],
      [-1.22, 0.84],
      [1.22, 0.84],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 2.2, 8), steelMat);
      pole.position.set(px, 1.14, pz);
      pole.castShadow = true;
      benchGroup.add(pole);
    }

    // Pitched tent canopy roof (two angled canvas slopes + brass ridge beam)
    const slopeGeo = new THREE.BoxGeometry(2.74, 0.08, 1.12);
    const roofBack = new THREE.Mesh(slopeGeo, canopyMat);
    roofBack.position.set(0, 2.38, -0.48);
    roofBack.rotation.x = -0.26;
    roofBack.castShadow = true;
    roofBack.receiveShadow = true;
    benchGroup.add(roofBack);

    const roofFront = new THREE.Mesh(slopeGeo, canopyMat);
    roofFront.position.set(0, 2.38, 0.48);
    roofFront.rotation.x = 0.26;
    roofFront.castShadow = true;
    roofFront.receiveShadow = true;
    benchGroup.add(roofFront);

    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.14), brassTrimMat);
    ridgeBeam.position.set(0, 2.55, 0);
    ridgeBeam.castShadow = true;
    benchGroup.add(ridgeBeam);

    // Back canvas half-curtain & hanging field lantern
    const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.72, 0.05), canopyMat);
    backCurtain.position.set(0, 1.85, -0.84);
    backCurtain.castShadow = true;
    benchGroup.add(backCurtain);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 8), lanternGlowMat);
    lantern.position.set(0.92, 2.15, 0.62);
    benchGroup.add(lantern);

    // Heavy oak core logging table with 3 granite core sticks + clipboard + sample tag box
    for (const tx of [-0.78, 0.56]) {
      for (const tz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.76, 0.09), darkOakMat);
        leg.position.set(tx, 0.46, tz);
        leg.castShadow = true;
        benchGroup.add(leg);
      }
    }
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 0.92), oakMat);
    benchTop.position.set(-0.11, 0.88, 0);
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    benchGroup.add(benchTop);

    // Open wooden core tray with 3 granite core sticks
    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.46), darkOakMat);
    trayBase.position.set(-0.36, 0.96, 0);
    benchGroup.add(trayBase);
    for (const cz of [-0.12, 0, 0.12]) {
      const coreStick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.8, 8),
        rockCoreMat
      );
      coreStick.rotation.z = Math.PI / 2;
      coreStick.position.set(-0.36, 1.02, cz);
      benchGroup.add(coreStick);
    }
    const logSheet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.44), canopyMat);
    logSheet.position.set(0.38, 0.95, 0.06);
    logSheet.rotation.y = -0.14;
    benchGroup.add(logSheet);

    // Geological strata map easel inside the right wing of the tent
    const easelStand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.07), darkOakMat);
    easelStand.position.set(0.95, 0.68, -0.32);
    easelStand.rotation.x = -0.18;
    benchGroup.add(easelStand);
    const mapBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.48, 0.05),
      new THREE.MeshStandardMaterial({ map: mapBoardTex, roughness: 0.72 })
    );
    mapBoard.position.set(0.95, 1.24, -0.26);
    mapBoard.rotation.y = -0.32;
    mapBoard.castShadow = true;
    benchGroup.add(mapBoard);

    scene.add(benchGroup);

    const benchHit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 2.1), hitboxMat);
    benchHit.position.set(0.85, 1.15, 1.78);
    scene.add(benchHit);
    interactableHitboxes.push({ kind: 'loggingBench', mesh: benchHit });

    // --- 5. Dusty Dirt Haul Road, Raised Loading Ramp & Yellow Haul Trucks ---
    const roadZ = 4.65;
    const dirtRoad = new THREE.Mesh(new THREE.BoxGeometry(padW - 0.1, 0.045, 2.25), roadMat);
    dirtRoad.position.set(0, 0.022, roadZ);
    dirtRoad.receiveShadow = true;
    scene.add(dirtRoad);

    // Loading bay pull-out apron connecting ramp to road
    const loadApron = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 1.45), roadMat);
    loadApron.position.set(4.15, 0.02, 3.15);
    loadApron.receiveShadow = true;
    scene.add(loadApron);

    // Wooden roadside guide posts & orange safety cones
    const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.56, 8);
    for (const px of [-6.4, -3.4, -0.5, 2.2, 6.2]) {
      const post = new THREE.Mesh(postGeo, darkOakMat);
      post.position.set(px, 0.28, 3.42);
      post.castShadow = true;
      scene.add(post);
      const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), yellowMat);
      reflector.position.set(px, 0.46, 3.42);
      scene.add(reflector);
    }

    const coneGeo = new THREE.ConeGeometry(0.12, 0.34, 8);
    for (const [cx, cz] of [
      [2.85, 3.0],
      [5.45, 3.0],
      [5.75, 1.1],
    ]) {
      const cone = new THREE.Mesh(coneGeo, coneOrangeMat);
      cone.position.set(cx, 0.17, cz);
      cone.castShadow = true;
      scene.add(cone);
    }

    // "MAJMUA →" Wooden Directional Signpost beside outgoing road
    const signGroup = new THREE.Group();
    signGroup.position.set(6.75, 0, 3.35);
    const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 0.11), darkOakMat);
    signPost.position.y = 0.725;
    signPost.castShadow = true;
    signGroup.add(signPost);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.5, 0.07),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 })
    );
    signBoard.position.set(0.1, 1.24, 0.05);
    signBoard.castShadow = true;
    signGroup.add(signBoard);
    scene.add(signGroup);

    // Raised Loading Ramp & Core Box Stack Pallet
    const loadZone = createDashedZoneGroup(2.45, 2.25, 0xf5b82e);
    loadZone.position.set(4.15, 0, 1.85);
    scene.add(loadZone);

    const loadRampGroup = new THREE.Group();
    loadRampGroup.position.set(4.15, 0, 1.85);

    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 1.65), cliffMat);
    rampDeck.position.y = 0.14;
    rampDeck.castShadow = true;
    rampDeck.receiveShadow = true;
    loadRampGroup.add(rampDeck);

    const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.35), sandstoneMat);
    rampSlope.position.set(-1.35, 0.12, 0);
    rampSlope.rotation.z = 0.28;
    rampSlope.receiveShadow = true;
    loadRampGroup.add(rampSlope);

    const loadPallet = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.32), darkOakMat);
    loadPallet.position.y = 0.34;
    loadPallet.castShadow = true;
    loadPallet.receiveShadow = true;
    loadRampGroup.add(loadPallet);

    // Dynamic stacked oak core boxes reflecting `rawCoreQueue`
    const stackedCoreBoxes: THREE.Mesh[] = [];
    const boxGeo = new THREE.BoxGeometry(0.66, 0.22, 0.44);
    for (let layer = 0; layer < 3; layer++) {
      for (const ox of [-0.38, 0.38]) {
        for (const oz of [-0.28, 0.28]) {
          const box = new THREE.Mesh(boxGeo, oakMat);
          box.position.set(ox, 0.51 + layer * 0.23, oz);
          box.castShadow = true;
          box.receiveShadow = true;
          box.visible = false;
          loadRampGroup.add(box);
          stackedCoreBoxes.push(box);
        }
      }
    }
    scene.add(loadRampGroup);

    // Yellow Haul Trucks (shuttle departing toward Majmua + parked standby / extra trucks)
    const truckMats = {
      yellow: yellowMat,
      gunmetal: gunmetalMat,
      glass: glassMat,
      wheel: treadMat,
      oak: oakMat,
      headlight: headlightMat,
    };

    const trucks: QuarryTruckActor[] = [
      createQuarryHaulTruck(truckMats, 'shuttle', 2.2, roadZ + 0.12),
      createQuarryHaulTruck(truckMats, 'parked', -4.7, roadZ - 0.15),
    ];
    trucks.forEach((tr) => scene.add(tr.group));

    const syncTrucks = () => {
      const tCount = Math.max(1, Math.min(4, propsRef.current.truckCount));
      // When truckCount >= 2, promote the second truck into active shuttle loop!
      if (tCount >= 2 && trucks[1].mode === 'parked') {
        trucks[1].mode = 'shuttle';
        trucks[1].phase = 'entering';
        trucks[1].pauseTimer = 0;
        trucks[1].loaded = false;
      }
      // Spawn up to 3rd active shuttle truck if truckCount >= 3
      while (trucks.length < Math.min(3, tCount)) {
        const extra = createQuarryHaulTruck(truckMats, 'shuttle', -7.2, roadZ + 0.12);
        extra.phase = 'entering';
        extra.loaded = false;
        trucks.push(extra);
        scene.add(extra.group);
      }
    };
    syncTrucks();

    // --- 6. Animated Yellow-Hardhat Field Workers & Geologists ---
    const workers: GeologistActor[] = [];
    const syncWorkers = () => {
      const target = Math.max(2, Math.min(6, propsRef.current.workerCount));
      const activeRigCount = Math.max(1, Math.min(MAX_RIG_SLOTS, propsRef.current.rigSlots));
      while (workers.length < target) {
        const idx = workers.length;
        const rigTarget = rigSlotCoords[idx % activeRigCount];
        const isGeologist = idx % 2 === 1;
        const w = createGeologistActor(
          geologistMats,
          isGeologist,
          new THREE.Vector3(rigTarget.x, 0, rigTarget.z + 1.15),
          new THREE.Vector3(0.85 + (idx % 2 === 0 ? -0.45 : 0.45), 0, 2.75),
          new THREE.Vector3(2.95, 0, 1.85 + (idx % 2 === 0 ? -0.24 : 0.24)),
          (idx * 0.37) % 1
        );
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    // --- 7. Dust Puffs & Upgrade Spark Burst Juice ---
    const puffs: DustPuff[] = [];
    const puffGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const puffBaseMat = new THREE.MeshStandardMaterial({
      color: 0xe6cda6,
      transparent: true,
      opacity: 0.62,
      roughness: 1,
    });

    const spawnDustPuff = (origin: THREE.Vector3, zOffset = 0.66, scale = 0.6) => {
      const currMine = propsRef.current.activeMine;
      const dustTint =
        currMine === 'mis' ? 0xe7bfa0 : currMine === 'temir' ? 0xcbd5e1 : 0xe8d1a8;
      const mat = puffBaseMat.clone();
      mat.color.setHex(dustTint);
      const m = new THREE.Mesh(puffGeo, mat);
      m.position.set(
        origin.x + (Math.random() - 0.5) * 0.36,
        Math.max(0.22, origin.y + 0.24),
        origin.z + zOffset + (Math.random() - 0.5) * 0.36
      );
      m.scale.setScalar(scale + Math.random() * 0.25);
      scene.add(m);
      puffs.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.6,
          0.72 + Math.random() * 0.48,
          (Math.random() - 0.5) * 0.6
        ),
        life: 0,
        maxLife: 1.15 + Math.random() * 0.45,
        baseScale: scale,
      });
    };

    const sparks: SparkParticle[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const spawnUpgradeBurst = (worldPos: THREE.Vector3, accentHex = 0xffd166, count = 16) => {
      for (let i = 0; i < count; i++) {
        const isDust = i % 3 === 0;
        const mat = new THREE.MeshStandardMaterial({
          color: isDust ? 0xf3dfbe : accentHex,
          emissive: isDust ? 0x000000 : accentHex,
          emissiveIntensity: isDust ? 0 : 0.9,
          transparent: true,
          opacity: 0.95,
          roughness: isDust ? 0.95 : 0.25,
        });
        const m = new THREE.Mesh(isDust ? puffGeo : sparkGeo, mat);
        m.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.5,
          worldPos.y + 0.55 + Math.random() * 0.5,
          worldPos.z + (Math.random() - 0.5) * 0.5
        );
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 1.6 + Math.random() * 2.2;
        scene.add(m);
        sparks.push({
          mesh: m,
          vel: new THREE.Vector3(
            Math.cos(angle) * spd,
            2.4 + Math.random() * 2.1,
            Math.sin(angle) * spd
          ),
          rotSpeed: new THREE.Vector3(
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9
          ),
          life: 0,
          maxLife: 0.55 + Math.random() * 0.32,
        });
      }
    };

    // Elastic scale-bounce controller for juicy upgrades & slot purchases
    const bounceMap = new Map<THREE.Object3D, { t: number; duration: number; amp: number }>();
    const triggerBounce = (obj: THREE.Object3D, amp = 0.26, duration = 0.46) => {
      bounceMap.set(obj, { t: 0, duration, amp });
    };

    // Track previous prop values so we trigger upgrade bounce + sparks cleanly on state changes
    let prevRigSlots = propsRef.current.rigSlots;
    let prevRigLevel = propsRef.current.rigLevel;
    let prevMarkingLevel = propsRef.current.markingLevel;
    let prevWorkerCount = propsRef.current.workerCount;
    let prevTruckCount = propsRef.current.truckCount;
    let prevUnlockedCount = propsRef.current.unlockedMines.length;
    let prevActiveMine = propsRef.current.activeMine;

    // --- 8. Raycasting Pointer Interaction (Tap Slots & Razvedka Terraces) ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 9) return; // User was orbiting camera

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(
        interactableHitboxes.map((h) => h.mesh),
        false
      );
      if (hits.length === 0) return;

      const hitObj = hits[0].object;
      const entry = interactableHitboxes.find((h) => h.mesh === hitObj);
      if (!entry) return;

      if (entry.kind === 'mineTerrace' && entry.mine) {
        const isUnlocked = propsRef.current.unlockedMines.includes(entry.mine);
        if (isUnlocked) {
          propsRef.current.onSelectMine(entry.mine);
          const th = terraceHandles.find((t) => t.mine === entry.mine);
          if (th) {
            triggerBounce(th.root, 0.14, 0.35);
            spawnUpgradeBurst(th.worldCenter, 0xf5b82e, 10);
          } else {
            triggerBounce(oltinPlaqueGroup, 0.16, 0.32);
          }
        } else {
          // Open Razvedka survey/unlock flow directly!
          const th = terraceHandles.find((t) => t.mine === entry.mine);
          if (th) triggerBounce(th.root, 0.12, 0.3);
          propsRef.current.onOpenRazvedkaForMine(entry.mine);
        }
        return;
      }

      if (entry.kind === 'rigSlot' && typeof entry.index === 'number') {
        const activeSlots = Math.max(1, Math.min(MAX_RIG_SLOTS, propsRef.current.rigSlots));
        if (entry.index >= activeSlots) {
          // Tapped empty yellow-dashed slot → buy next rig slot if affordable!
          const nextCost = getRigSlotCost(activeSlots);
          if (propsRef.current.cash >= nextCost && activeSlots < MAX_RIG_SLOTS) {
            propsRef.current.onBuyRigSlot();
          } else {
            // Subtle shake/bounce hint on empty pad
            triggerBounce(rigUnits[entry.index].emptyPadGroup, 0.14, 0.28);
          }
        } else {
          // Tapped an active rig → playful tactile bounce + dust puff!
          const rig = rigUnits[entry.index];
          triggerBounce(rig.rigGroup, 0.14, 0.3);
          spawnDustPuff(rig.pos, 0.66, 0.75);
          propsRef.current.onDrillPulse?.();
        }
        return;
      }

      if (entry.kind === 'loggingBench') {
        triggerBounce(benchGroup, 0.13, 0.3);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // --- 9. Screen Projection for Minimal Crisp Stage Badges ---
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const drillLabelWorld = new THREE.Vector3(-1.6, 3.85, -1.4);
    const markLabelWorld = new THREE.Vector3(0.95, 3.15, 1.75);
    const stackPopupWorld = new THREE.Vector3(4.15, 1.7, 1.85);

    // --- 10. Main 60fps Animation Loop ---
    let prevTime = performance.now();
    let dustAcc = 0;
    let truckDustAcc = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        rigSlots: currRigSlots,
        rigLevel: currRigLevel,
        markingLevel: mLvl,
        workerCount: wCount,
        truckCount: tCount,
        boostActive: boosted,
        rawCoreQueue: rawQ,
        cash: currCash,
        activeMine: currMine,
        unlockedMines: currUnlocked,
        explorationState: currExp,
      } = propsRef.current;

      const activeSlots = Math.max(1, Math.min(MAX_RIG_SLOTS, currRigSlots));
      const globalMult = boosted ? 2.0 : 1.0;

      // Detect upgrades/expansions and fire juicy bounce + spark bursts
      if (currRigSlots > prevRigSlots) {
        const newIdx = Math.min(MAX_RIG_SLOTS - 1, currRigSlots - 1);
        const rig = rigUnits[newIdx];
        if (rig) {
          triggerBounce(rig.rigGroup, 0.3, 0.5);
          spawnUpgradeBurst(rig.pos, 0xffd166, 20);
        }
      }
      prevRigSlots = currRigSlots;

      if (currRigLevel > prevRigLevel) {
        for (let i = 0; i < activeSlots; i++) {
          triggerBounce(rigUnits[i].rigGroup, 0.26, 0.48);
          spawnUpgradeBurst(
            rigUnits[i].pos,
            currRigLevel >= 5 ? 0xffd166 : 0x4df9d8,
            14
          );
        }
      }
      prevRigLevel = currRigLevel;

      if (mLvl > prevMarkingLevel) {
        triggerBounce(benchGroup, 0.25, 0.46);
        spawnUpgradeBurst(new THREE.Vector3(0.85, 0.6, 1.78), 0xffae34, 18);
      }
      prevMarkingLevel = mLvl;

      if (wCount > prevWorkerCount) {
        triggerBounce(benchGroup, 0.16, 0.36);
        spawnUpgradeBurst(new THREE.Vector3(0.85, 0.35, 2.55), 0x7ec4ef, 12);
      }
      prevWorkerCount = wCount;

      if (tCount > prevTruckCount) {
        triggerBounce(loadRampGroup, 0.2, 0.42);
        spawnUpgradeBurst(new THREE.Vector3(4.15, 0.5, 3.6), 0xffd166, 16);
      }
      prevTruckCount = tCount;

      if (currUnlocked.length > prevUnlockedCount) {
        const latest = currUnlocked[currUnlocked.length - 1];
        const th = terraceHandles.find((t) => t.mine === latest);
        if (th) {
          triggerBounce(th.root, 0.24, 0.52);
          spawnUpgradeBurst(th.worldCenter, 0x6ee7b7, 22);
        }
      }
      prevUnlockedCount = currUnlocked.length;

      if (currMine !== prevActiveMine) {
        // Gentle bounce on active rigs when switching mine pits
        for (let i = 0; i < activeSlots; i++) {
          triggerBounce(rigUnits[i].rigGroup, 0.15, 0.34);
        }
      }
      prevActiveMine = currMine;

      // Dynamically tint active quarry pit ore veins to activeMine
      if (currMine === 'mis') {
        activeOreVeinMat.color.setHex(0xea7b3c);
        activeOreVeinMat.emissive.setHex(0x9a3412);
      } else if (currMine === 'temir') {
        activeOreVeinMat.color.setHex(0x88adc9);
        activeOreVeinMat.emissive.setHex(0x334155);
      } else {
        activeOreVeinMat.color.setHex(0xf5b82e);
        activeOreVeinMat.emissive.setHex(0xd97706);
      }

      // Sync workers, trucks, and upgrade visual tier on logging bench
      syncWorkers();
      syncTrucks();
      applyUpgradeVisualTier(benchGroup, mLvl);

      // Update Oltin/Mis/Temir terrace states & fluttering Razvedka flags
      oltinActiveFrame.visible = currMine === 'oltin';
      terraceHandles.forEach((th) => {
        const unlocked = currUnlocked.includes(th.mine);
        th.lockedGroup.visible = !unlocked;
        th.unlockedGroup.visible = unlocked;
        th.activeFrame.visible = unlocked && currMine === th.mine;

        if (!unlocked) {
          const cfg = MINE_CONFIGS[th.mine];
          const isDiscovered =
            currExp.status === 'discovered' && currExp.targetMine === th.mine;
          const isSurveyingThis =
            currExp.status === 'surveying' &&
            ((currExp.sectorId === 'shimol' && th.mine === 'mis') ||
              (currExp.sectorId === 'tog' && th.mine === 'temir'));
          const affordable = currCash >= cfg.directBuyCost;
          const highlight = isDiscovered || affordable;
          const subText = isDiscovered
            ? 'TOPILDI! LITSENZIYA'
            : isSurveyingThis
              ? `QIDIRUV ${Math.ceil(currExp.remainingSeconds)}s`
              : `RAZVEDKA · ${formatMoney(cfg.directBuyCost)}`;
          const key = `${subText}|${highlight}`;
          if (key !== th.lastDecalKey) {
            th.lastDecalKey = key;
            const nextTex = createLockedTerraceDecalTexture(
              disposableTextures,
              cfg.label,
              subText,
              cfg.accentHex,
              highlight
            );
            th.decalMat.map = nextTex;
            th.decalMat.needsUpdate = true;
            th.padlockBodyMat.color.set(highlight ? '#6ee7b7' : '#e2e8f0');
          }
          // Gentle wind flutter on Razvedka survey flag
          th.flagMesh.rotation.y = Math.sin(now * 0.0055 + (th.mine === 'mis' ? 0 : 2.1)) * 0.24;
        }
      });

      // Update 4 Drill Rig Slots (visibility, empty price decals, visual tiers, dual-mast, plunging rods)
      const nextSlotCost = getRigSlotCost(activeSlots);
      const slotCostText = formatMoney(nextSlotCost);
      const slotAffordable = activeSlots < MAX_RIG_SLOTS && currCash >= nextSlotCost;
      const drillSpeed =
        (1.0 + Math.max(0, activeSlots - 1) * 0.14 + Math.max(0, currRigLevel - 1) * 0.15) *
        globalMult;

      rigUnits.forEach((rig) => {
        const isBuilt = rig.slotIndex < activeSlots;
        rig.rigGroup.visible = isBuilt;
        rig.emptyPadGroup.visible = !isBuilt;

        if (!isBuilt) {
          if (
            rig.lastEmptyAffordable !== slotAffordable ||
            rig.lastEmptyCostText !== slotCostText
          ) {
            rig.lastEmptyAffordable = slotAffordable;
            rig.lastEmptyCostText = slotCostText;
            const nextTex = createEmptyRigSlotDecalTexture(
              disposableTextures,
              slotCostText,
              slotAffordable
            );
            rig.emptyPriceMat.map = nextTex;
            rig.emptyPriceMat.needsUpdate = true;
          }
          // Subtle breathing pulse on the next buyable empty pad when affordable
          const isNextBuyable = rig.slotIndex === activeSlots && slotAffordable;
          if (isNextBuyable && !bounceMap.has(rig.emptyPadGroup)) {
            const pulse = 1 + Math.sin(now * 0.005) * 0.025;
            rig.emptyPadGroup.scale.set(pulse, 1, pulse);
          } else if (!bounceMap.has(rig.emptyPadGroup)) {
            rig.emptyPadGroup.scale.set(1, 1, 1);
          }
          return;
        }

        // Apply shared visual upgrade tier (Lv.1-2 basic yellow -> Lv.3-4 steel+LEDs -> Lv.5+ gold dual-mast pro)
        applyUpgradeVisualTier(rig.baseBodyGroup, currRigLevel);
        rig.stabilizerGroup.visible = currRigLevel >= 3;
        rig.dualMastGroup.visible = currRigLevel >= 5;

        rig.phase += dt * 2.25 * drillSpeed;
        const plunge = 0.5 + 0.5 * Math.sin(rig.phase);
        rig.rotaryHead.position.y = 1.48 + plunge * 1.08;
        rig.drillRod.position.y = 0.74 + plunge * 0.56;
        rig.drillRod.rotation.y += dt * 15.0 * globalMult;

        if (rig.dualMastGroup.visible) {
          const plunge2 = 0.5 + 0.5 * Math.sin(rig.phase + Math.PI);
          rig.secondaryRotaryHead.position.y = 1.42 + plunge2 * 1.0;
          rig.secondaryDrillRod.position.y = 0.68 + plunge2 * 0.52;
          rig.secondaryDrillRod.rotation.y -= dt * 16.0 * globalMult;
        }
      });

      // Spawn sandstone drill dust puffs around active rigs
      dustAcc += dt * drillSpeed;
      if (dustAcc >= 0.34) {
        dustAcc = 0;
        const pickIdx = Math.floor(Math.random() * activeSlots);
        const pick = rigUnits[pickIdx];
        if (pick) spawnDustPuff(pick.pos, 0.66, 0.58);
      }

      // Update stacked core boxes at loading ramp
      const visibleBoxes = Math.min(stackedCoreBoxes.length, Math.max(2, rawQ));
      for (let i = 0; i < stackedCoreBoxes.length; i++) {
        stackedCoreBoxes[i].visible = i < visibleBoxes;
      }

      // Animate Yellow Haul Trucks along dusty quarry road toward Majmua
      truckDustAcc += dt * globalMult;
      const emitTruckDust = truckDustAcc >= 0.28;
      if (emitTruckDust) truckDustAcc = 0;

      trucks.forEach((tr, tIdx) => {
        if (tr.mode === 'parked') {
          // Subtle idle engine vibration for parked standby truck
          tr.group.position.y = Math.sin(now * 0.025 + tIdx) * 0.008;
          tr.cargoBoxes.forEach((b, bi) => {
            b.visible = bi < 3;
          });
          return;
        }

        const tSpeed = tr.speed * globalMult;
        if (tr.phase === 'entering') {
          tr.x += dt * tSpeed;
          tr.wheels.forEach((w) => {
            w.rotation.z -= dt * tSpeed * 3.8;
          });
          tr.cargoBoxes.forEach((b) => {
            b.visible = false;
          });
          if (emitTruckDust) {
            spawnDustPuff(new THREE.Vector3(tr.x - 0.9, 0.05, tr.group.position.z), 0, 0.42);
          }
          if (tr.x >= 4.0) {
            tr.x = 4.0;
            tr.phase = 'loading';
            tr.pauseTimer = 1.8 / globalMult;
          }
        } else if (tr.phase === 'loading') {
          tr.pauseTimer -= dt;
          const loadFrac = Math.max(0, Math.min(1, 1 - tr.pauseTimer / (1.8 / globalMult)));
          const boxesLoaded = Math.ceil(loadFrac * tr.cargoBoxes.length);
          tr.cargoBoxes.forEach((b, bi) => {
            b.visible = bi < boxesLoaded;
          });
          tr.group.position.y = Math.sin(now * 0.02 + tIdx) * 0.008;
          if (tr.pauseTimer <= 0) {
            tr.loaded = true;
            tr.phase = 'departing';
          }
        } else {
          // Departing east (+X) carrying core boxes toward Majmua!
          tr.x += dt * tSpeed * 1.15;
          tr.wheels.forEach((w) => {
            w.rotation.z -= dt * tSpeed * 4.2;
          });
          tr.cargoBoxes.forEach((b) => {
            b.visible = true;
          });
          if (emitTruckDust) {
            spawnDustPuff(new THREE.Vector3(tr.x - 1.05, 0.05, tr.group.position.z), 0, 0.48);
          }
          if (tr.x > 7.6) {
            tr.x = -7.6 - tIdx * 2.4;
            tr.loaded = false;
            tr.phase = 'entering';
          }
        }
        tr.group.position.x = tr.x;
      });

      // Update Geologists & Field Workers: Rig -> Logging Tent -> Loading Ramp
      const markSpeed = (1.0 + (mLvl - 1) * 0.22) * globalMult;
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const wSpeed = w.speed * globalMult;

        if (w.phase === 'toRig') {
          w.t += dt * wSpeed * 0.65;
          w.group.position.lerpVectors(w.stackPos, w.rigPos, Math.min(1, w.t));
          w.group.lookAt(w.rigPos.x, 0, w.rigPos.z);
          const swing = Math.sin(now * 0.011 * globalMult + w.bobOffset) * 0.45;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -swing * 0.7;
          w.rightArm.rotation.x = swing * 0.7;
          w.group.position.y = Math.abs(Math.sin(now * 0.011 * globalMult + w.bobOffset)) * 0.04;
          if (w.t >= 1) {
            w.phase = 'collecting';
            w.t = 0;
          }
        } else if (w.phase === 'collecting') {
          w.t += dt * drillSpeed * 1.25;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = -1.0;
          w.rightArm.rotation.x = -1.0;
          if (w.t >= 1) {
            w.carriedBox.visible = true;
            w.phase = 'toBench';
            w.t = 0;
            propsRef.current.onDrillPulse?.();
          }
        } else if (w.phase === 'toBench') {
          w.t += dt * wSpeed * 0.68;
          w.group.position.lerpVectors(w.rigPos, w.benchPos, Math.min(1, w.t));
          w.group.lookAt(w.benchPos.x, 0, w.benchPos.z);
          const swing = Math.sin(now * 0.01 * globalMult + w.bobOffset) * 0.42;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -1.05;
          w.rightArm.rotation.x = -1.05;
          w.group.position.y = Math.abs(Math.sin(now * 0.01 * globalMult + w.bobOffset)) * 0.035;
          if (w.t >= 1) {
            w.phase = 'marking';
            w.t = 0;
          }
        } else if (w.phase === 'marking') {
          w.group.lookAt(0.85, 0, 1.78);
          w.t += dt * markSpeed * 1.15;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = -1.1 + Math.sin(now * 0.02) * 0.18;
          w.rightArm.rotation.x = -1.1 - Math.sin(now * 0.02) * 0.18;
          if (w.t >= 1) {
            w.phase = 'toStack';
            w.t = 0;
          }
        } else {
          w.t += dt * wSpeed * 0.85;
          w.group.position.lerpVectors(w.benchPos, w.stackPos, Math.min(1, w.t));
          w.group.lookAt(w.stackPos.x, 0, w.stackPos.z);
          const swing = Math.sin(now * 0.01 * globalMult + w.bobOffset) * 0.4;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          if (w.t >= 1) {
            w.carriedBox.visible = false;
            const pt = projectToScreen(stackPopupWorld);
            propsRef.current.onCoreBoxTagged(pt.x, pt.y);
            const nextRig =
              rigUnits[(i + Math.floor(now / 1000)) % Math.max(1, activeSlots)];
            if (nextRig) {
              w.rigPos.set(nextRig.pos.x, 0, nextRig.pos.z + 1.15);
            }
            w.phase = 'toRig';
            w.t = 0;
          }
        }
      }

      // Update elastic scale-bounce animations
      bounceMap.forEach((b, obj) => {
        b.t += dt;
        if (b.t >= b.duration) {
          obj.scale.set(1, 1, 1);
          bounceMap.delete(obj);
          return;
        }
        const p = b.t / b.duration;
        const decay = Math.exp(-5.5 * p);
        const wave = Math.sin(p * Math.PI * 3.0) * decay * b.amp;
        obj.scale.set(1 + wave * 0.85, 1 + wave * 1.18, 1 + wave * 0.85);
      });

      // Update dust puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        const frac = p.life / p.maxLife;
        if (frac >= 1) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          puffs.splice(i, 1);
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(p.baseScale + frac * 1.15);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.56;
      }

      // Update upgrade burst sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        const frac = sp.life / sp.maxLife;
        if (frac >= 1) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
          continue;
        }
        sp.vel.y -= 7.8 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += sp.rotSpeed.x * dt;
        sp.mesh.rotation.y += sp.rotSpeed.y * dt;
        sp.mesh.scale.setScalar(Math.max(0.05, 1 - frac * 0.75));
        (sp.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - frac);
      }

      controls.update();
      renderer.render(scene, camera);

      if (drillLabelRef.current) {
        const p = projectToScreen(drillLabelWorld);
        drillLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (markLabelRef.current) {
        const p = projectToScreen(markLabelWorld);
        markLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
    };

    rafId = requestAnimationFrame(animate);
    const handleResize = () => applyResponsiveCamera();
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry) geometries.add(obj.geometry);
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => materials.add(m));
          } else if (obj.material) {
            materials.add(obj.material);
          }
        }
      });
      geometries.add(puffGeo);
      geometries.add(sparkGeo);
      materials.add(puffBaseMat);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Compact Mine Selector Pill (Oltin / Mis / Temir) cleanly below RoomSwitcher */}
      <div className="pointer-events-none fixed inset-x-0 top-[104px] z-20 flex justify-center px-2 sm:top-[116px]">
        <div
          id="kon-mine-selector"
          className="hud-glass pointer-events-auto inline-flex items-center gap-1 rounded-full p-1"
        >
          {(['oltin', 'mis', 'temir'] as MineType[]).map((mineId) => {
            const cfg = MINE_CONFIGS[mineId];
            const unlocked = unlockedMines.includes(mineId);
            const active = activeMine === mineId;
            const canDirectBuy = !unlocked && cash >= cfg.directBuyCost;
            return (
              <button
                key={mineId}
                id={`mine-btn-${mineId}`}
                type="button"
                onClick={() =>
                  unlocked ? onSelectMine(mineId) : onOpenRazvedkaForMine(mineId)
                }
                className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition sm:px-3 sm:py-1 sm:text-xs ${
                  active
                    ? 'border border-amber-300/85 bg-amber-500/35 text-amber-50 shadow-sm'
                    : unlocked
                      ? 'border border-transparent text-amber-100/80 hover:bg-amber-400/15'
                      : canDirectBuy
                        ? 'border border-emerald-300/60 bg-emerald-700/35 text-emerald-100'
                        : 'border border-transparent text-amber-100/55 hover:bg-amber-400/10'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: cfg.accentHex }}
                />
                <span>{cfg.label}</span>
                {!unlocked && (
                  <span className="font-mono-num text-[9.5px] opacity-85">
                    🔒 {formatMoney(cfg.directBuyCost)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal Crisp Stage Badges (zero cluttered banners over locked Razvedka terraces!) */}
      <div
        ref={drillLabelRef}
        id="badge-kon-drill"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-amber-300/65 bg-[#1e1710]/85 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-amber-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Burg‘ulash · {rigSlots}/{MAX_RIG_SLOTS} · D{rigLevel}
      </div>
      <div
        ref={markLabelRef}
        id="badge-kon-markirovka"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-orange-300/65 bg-[#23170e]/85 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-orange-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Markirovka · D{markingLevel}
      </div>
    </div>
  );
}
