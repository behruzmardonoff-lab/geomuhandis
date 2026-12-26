import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { formatMoney, MAX_VISIBLE_RIGS, MINE_CONFIGS } from '../game/state';
import type { MineType } from '../game/types';
import { applyUpgradeVisualTier } from './builders/shared';

export interface KonSceneProps {
  rigCount: number;
  markingLevel: number;
  workerCount: number;
  boostActive: boolean;
  rawCoreQueue: number;
  cash: number;
  activeMine: MineType;
  unlockedMines: MineType[];
  onSelectMine: (mine: MineType) => void;
  onUnlockMineOrOpenRazvedka: (mine: MineType) => void;
  onCoreBoxTagged: (screenX: number, screenY: number) => void;
  onDrillPulse?: () => void;
}

interface DrillRigActor {
  group: THREE.Group;
  rotaryHead: THREE.Group;
  drillRod: THREE.Mesh;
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
  phase: 'toRig' | 'collecting' | 'toBench' | 'marking' | 'toStack';
  t: number;
  speed: number;
  bobOffset: number;
  rigPos: THREE.Vector3;
  benchPos: THREE.Vector3;
  stackPos: THREE.Vector3;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createDesertDirtTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit sandstone dirt base (#c49a6c)
  ctx.fillStyle = '#c49a6c';
  ctx.fillRect(0, 0, size, size);

  let seed = 3191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Soft desert dust patches
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 52;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(218, 180, 132, 0.25)' : 'rgba(143, 109, 74, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine sandstone gravel speckles
  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = 0.06 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.5 ? `rgba(248, 224, 188, ${a})` : `rgba(104, 74, 48, ${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle graded quarry track arcs
  ctx.strokeStyle = 'rgba(132, 96, 62, 0.24)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(40, 420);
  ctx.quadraticCurveTo(260, 310, 470, 390);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDashedZoneGroup(width: number, depth: number, color = 0xf5b82e): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const dashLen = 0.36;
  const gap = 0.2;
  const thickness = 0.08;
  const y = 0.015;

  const addLineX = (z: number) => {
    const count = Math.max(2, Math.floor((width + gap) / (dashLen + gap)));
    const step = width / count;
    const geo = new THREE.BoxGeometry(Math.min(dashLen, step * 0.65), 0.014, thickness);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(-width / 2 + step * (i + 0.5), y, z);
      group.add(m);
    }
  };
  const addLineZ = (x: number) => {
    const count = Math.max(2, Math.floor((depth + gap) / (dashLen + gap)));
    const step = depth / count;
    const geo = new THREE.BoxGeometry(thickness, 0.014, Math.min(dashLen, step * 0.65));
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, -depth / 2 + step * (i + 0.5));
      group.add(m);
    }
  };
  addLineX(-depth / 2);
  addLineX(depth / 2);
  addLineZ(-width / 2);
  addLineZ(width / 2);
  return group;
}

function createDrillRigActor(
  mats: {
    yellow: THREE.Material;
    steel: THREE.Material;
    gunmetal: THREE.Material;
    tread: THREE.Material;
    chrome: THREE.Material;
  },
  pos: THREE.Vector3,
  phaseOffset: number
): DrillRigActor {
  const g = new THREE.Group();
  g.position.copy(pos);

  // Tracked crawler treads
  for (const tx of [-0.54, 0.54]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 1.48), mats.tread);
    tread.position.set(tx, 0.15, 0);
    tread.castShadow = true;
    tread.receiveShadow = true;
    g.add(tread);
  }

  // Main yellow engine body + cab
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 1.38), mats.yellow);
  deck.position.set(0, 0.48, -0.04);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const engineHood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.72), mats.steel);
  engineHood.position.set(0, 0.9, -0.34);
  engineHood.castShadow = true;
  g.add(engineHood);

  // Tall steel derrick mast in front (+Z)
  for (const mx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 2.95, 0.085), mats.steel);
    rail.position.set(mx, 1.62, 0.52);
    rail.castShadow = true;
    g.add(rail);
  }
  const mastTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.32), mats.yellow);
  mastTop.position.set(0, 3.12, 0.52);
  mastTop.castShadow = true;
  g.add(mastTop);

  // Cross braces on mast
  for (const my of [1.1, 1.8, 2.5]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), mats.gunmetal);
    bar.position.set(0, my, 0.48);
    g.add(bar);
  }

  // Borehole collar ring on rock pad
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 10), mats.gunmetal);
  collar.position.set(0, 0.06, 0.62);
  g.add(collar);

  // Animated plunging rotary drive head + spinning steel drill rod
  const rotaryHead = new THREE.Group();
  rotaryHead.position.set(0, 2.15, 0.62);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), mats.yellow);
  headBox.castShadow = true;
  rotaryHead.add(headBox);
  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), mats.gunmetal);
  chuck.position.y = -0.24;
  rotaryHead.add(chuck);
  g.add(rotaryHead);

  const drillRod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.35, 10), mats.chrome);
  drillRod.position.set(0, 1.15, 0.62);
  drillRod.castShadow = true;
  g.add(drillRod);

  return { group: g, rotaryHead, drillRod, phase: phaseOffset, pos: pos.clone() };
}

function createGeologistActor(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    overalls: THREE.Material;
    vest: THREE.Material;
    boots: THREE.Material;
    oak: THREE.Material;
  },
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

  // High-visibility geologist field vest
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), mats.vest);
  vest.position.y = 0.63;
  vest.castShadow = true;
  group.add(vest);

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
  const leftArm = new THREE.Mesh(armGeo, mats.vest);
  leftArm.position.set(-0.22, 0.62, 0);
  leftArm.castShadow = true;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, mats.vest);
  rightArm.position.set(0.22, 0.62, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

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
    phase: initT > 0.5 ? 'toBench' : 'toRig',
    t: initT,
    speed: 1.05 + Math.random() * 0.2,
    bobOffset: Math.random() * Math.PI * 2,
    rigPos: rigPos.clone(),
    benchPos: benchPos.clone(),
    stackPos: stackPos.clone(),
  };
}

export function KonScene({
  rigCount,
  markingLevel,
  workerCount,
  boostActive,
  rawCoreQueue,
  cash,
  activeMine,
  unlockedMines,
  onSelectMine,
  onUnlockMineOrOpenRazvedka,
  onCoreBoxTagged,
  onDrillPulse,
}: KonSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const drillLabelRef = useRef<HTMLDivElement>(null);
  const markLabelRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef({
    rigCount,
    markingLevel,
    workerCount,
    boostActive,
    rawCoreQueue,
    activeMine,
    onCoreBoxTagged,
    onDrillPulse,
  });
  propsRef.current = {
    rigCount,
    markingLevel,
    workerCount,
    boostActive,
    rawCoreQueue,
    activeMine,
    onCoreBoxTagged,
    onDrillPulse,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // --- Renderer Setup ---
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

    // --- Sunlit Desert Sky Backdrop ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7ec4ef');
    scene.fog = new THREE.Fog('#9fd3f2', 52, 115);

    // --- Responsive Camera & Controls ---
    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      140
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minPolarAngle = 0.46;
    controls.maxPolarAngle = 1.12;
    controls.minAzimuthAngle = -0.2;
    controls.maxAzimuthAngle = 1.45;
    controls.minDistance = 14;
    controls.maxDistance = 54;
    controls.target.set(0.0, 0.9, 0.0);

    const applyResponsiveCamera = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 43;
        camera.position.set(23.8, 20.6, 27.4);
        controls.maxDistance = 52;
      } else if (aspect < 1.1) {
        camera.fov = 36;
        camera.position.set(17.2, 15.0, 19.8);
        controls.maxDistance = 42;
      } else {
        camera.fov = 34;
        camera.position.set(16.8, 14.6, 19.2);
        controls.maxDistance = 40;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    applyResponsiveCamera();
    controls.update();

    // --- Warm Golden Desert Sun Lighting ---
    const ambientLight = new THREE.AmbientLight(0xfff1d8, 0.34);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(0xd9f0ff, 0xa87d52, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff2d2, 1.9);
    sunLight.position.set(12, 17, 10);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    const d = 10.5;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    // --- Procedural Materials ---
    const dirtTex = createDesertDirtTexture();
    const sandPadMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94, metalness: 0.02 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc49a6c, roughness: 0.92, metalness: 0.02 });
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x8f6d4a, roughness: 0.94, metalness: 0.03 });
    const cliffDarkMat = new THREE.MeshStandardMaterial({ color: 0x6f5338, roughness: 0.94, metalness: 0.04 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.14 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.54, metalness: 0.28 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.52, metalness: 0.32 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, roughness: 0.25, metalness: 0.65 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb87b3b, roughness: 0.78, metalness: 0.02 });
    const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x82562d, roughness: 0.85, metalness: 0.02 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.85, metalness: 0.02 });
    const rockCoreMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.9 });
    const scrubMat = new THREE.MeshStandardMaterial({ color: 0x6d8c54, roughness: 0.92 });

    // Mineral ore vein material (dynamically tinted by activeMine: Oltin / Mis / Temir)
    const oreVeinMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.45,
    });

    const geologistMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x2f75c4, roughness: 0.74 }),
      vest: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.68 }),
      boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
      oak: oakMat,
    };

    // --- 1. Terraced Desert-Mountain Quarry Diorama Slab ---
    const padW = 13.0;
    const padD = 10.8;
    const groundSlab = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.72, padD), [
      cliffMat,
      cliffMat,
      sandPadMat,
      cliffDarkMat,
      cliffMat,
      cliffMat,
    ]);
    groundSlab.position.set(0, -0.36, 0);
    groundSlab.receiveShadow = true;
    scene.add(groundSlab);

    const bedrockLip = new THREE.Mesh(
      new THREE.BoxGeometry(padW + 0.24, 0.22, padD + 0.24),
      cliffDarkMat
    );
    bedrockLip.position.set(0, -0.82, 0);
    scene.add(bedrockLip);

    // Terraced sandstone rock cliffs framing the back (-Z) & left (-X) edges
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
    };
    // Lower back bench
    addTerraceBlock(0, 0.65, -4.25, 12.6, 1.3, 2.1, sandstoneMat);
    // Upper back cliff terrace
    addTerraceBlock(-0.5, 1.95, -4.85, 11.4, 1.45, 1.25, cliffMat);
    addTerraceBlock(-3.2, 3.05, -5.0, 5.2, 0.95, 0.95, cliffDarkMat);
    addTerraceBlock(3.4, 2.85, -4.95, 4.2, 0.85, 0.95, cliffMat);
    // Left stepped cliffside
    addTerraceBlock(-5.65, 0.75, -0.2, 1.65, 1.5, 9.8, sandstoneMat);
    addTerraceBlock(-6.05, 2.0, -1.6, 0.95, 1.35, 6.2, cliffMat);

    // Sparkling mineral ore vein clusters embedded along cliff face
    const veinGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const veinCoords: [number, number, number][] = [
      [-3.8, 1.15, -3.12],
      [-1.5, 1.35, -3.14],
      [1.2, 1.2, -3.15],
      [3.7, 1.3, -3.12],
      [-4.75, 1.18, -0.8],
      [-4.75, 1.05, 1.4],
    ];
    for (const [vx, vy, vz] of veinCoords) {
      const v = new THREE.Mesh(veinGeo, oreVeinMat);
      v.position.set(vx, vy, vz);
      v.scale.set(1.3, 0.85, 0.7);
      v.rotation.set(vx, vy, vz);
      v.castShadow = true;
      scene.add(v);
    }

    // Low-poly desert boulders & scrub tufts on cliffs for organic feel
    const boulderGeo = new THREE.DodecahedronGeometry(0.36, 0);
    for (const [bx, by, bz, sc] of [
      [-5.6, 1.65, 3.6, 1.0],
      [5.4, 1.45, -3.8, 1.15],
      [-1.8, 3.65, -5.0, 0.95],
      [4.5, 3.4, -4.9, 0.85],
    ]) {
      const b = new THREE.Mesh(boulderGeo, cliffDarkMat);
      b.position.set(bx, by, bz);
      b.scale.set(sc * 1.2, sc * 0.75, sc);
      b.castShadow = true;
      scene.add(b);
    }
    const bushGeo = new THREE.DodecahedronGeometry(0.24, 0);
    for (const [sx, sy, sz] of [
      [-5.5, 1.58, 2.2],
      [4.9, 1.4, -3.4],
      [-4.2, 3.6, -4.9],
    ]) {
      const bush = new THREE.Mesh(bushGeo, scrubMat);
      bush.position.set(sx, sy, sz);
      bush.scale.set(1.2, 0.75, 1.2);
      scene.add(bush);
    }

    // --- 2. Stage 1: Drill Rig Pads & Multiple Expandable Yellow Drill Rigs ---
    const rigSlots: THREE.Vector3[] = [
      new THREE.Vector3(-2.6, 0, -1.65),
      new THREE.Vector3(0.45, 0, -1.75),
      new THREE.Vector3(3.35, 0, -1.65),
      new THREE.Vector3(-2.6, 0, 1.55),
    ];

    // Safety-yellow dashed drill pad outlines on all 4 rig slots
    rigSlots.forEach((pos) => {
      const zone = createDashedZoneGroup(2.15, 2.15);
      zone.position.set(pos.x, 0, pos.z);
      scene.add(zone);
    });

    const drillRigs: DrillRigActor[] = [];
    const syncRigs = () => {
      const target = Math.max(1, Math.min(MAX_VISIBLE_RIGS, propsRef.current.rigCount));
      while (drillRigs.length < target) {
        const idx = drillRigs.length;
        const rig = createDrillRigActor(
          {
            yellow: yellowMat,
            steel: steelMat,
            gunmetal: gunmetalMat,
            tread: treadMat,
            chrome: chromeMat,
          },
          rigSlots[idx],
          idx * 1.4
        );
        drillRigs.push(rig);
        scene.add(rig.group);
      }
    };
    syncRigs();

    // --- 3. Stage 2: Markirovka Geological Logging Bench + Loading Zone ---
    const markZone = createDashedZoneGroup(2.9, 2.35);
    markZone.position.set(1.65, 0, 2.05);
    scene.add(markZone);

    const benchGroup = new THREE.Group();
    benchGroup.position.set(1.55, 0, 1.85);

    // Sunlit desert field shade canopy over the geologist's logging bench
    for (const [px, pz] of [
      [-1.15, -0.78],
      [1.15, -0.78],
      [-1.15, 0.78],
      [1.15, 0.78],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 8), steelMat);
      pole.position.set(px, 1.125, pz);
      pole.castShadow = true;
      benchGroup.add(pole);
    }
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.09, 1.82), canopyMat);
    tarp.position.set(0, 2.25, 0);
    tarp.rotation.x = 0.06;
    tarp.castShadow = true;
    tarp.receiveShadow = true;
    benchGroup.add(tarp);

    // Oak logging workbench with core sample tray + clipboard + paint marker
    for (const tx of [-0.82, 0.82]) {
      for (const tz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.78, 0.09), darkOakMat);
        leg.position.set(tx, 0.39, tz);
        leg.castShadow = true;
        benchGroup.add(leg);
      }
    }
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.96), oakMat);
    benchTop.position.set(0, 0.82, 0);
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    benchGroup.add(benchTop);

    // Open wooden core tray with 3 granite core sticks on bench
    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.46), darkOakMat);
    trayBase.position.set(-0.28, 0.9, 0);
    benchGroup.add(trayBase);
    for (const cz of [-0.12, 0, 0.12]) {
      const coreStick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.82, 8), rockCoreMat);
      coreStick.rotation.z = Math.PI / 2;
      coreStick.position.set(-0.28, 0.96, cz);
      benchGroup.add(coreStick);
    }
    const logSheet = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.48), canopyMat);
    logSheet.position.set(0.55, 0.89, 0.08);
    logSheet.rotation.y = -0.15;
    benchGroup.add(logSheet);
    scene.add(benchGroup);

    // Loading Zone Pallet (holds stacked labeled core boxes ready for Kesish haul truck!)
    const loadZone = createDashedZoneGroup(2.15, 2.05);
    loadZone.position.set(4.55, 0, 2.55);
    scene.add(loadZone);

    const loadPallet = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 1.35), darkOakMat);
    loadPallet.position.set(4.55, 0.07, 2.55);
    loadPallet.castShadow = true;
    loadPallet.receiveShadow = true;
    scene.add(loadPallet);

    // Dynamic stacked core boxes reflecting `rawCoreQueue`
    const stackedCoreBoxes: THREE.Mesh[] = [];
    const boxGeo = new THREE.BoxGeometry(0.66, 0.22, 0.44);
    for (let layer = 0; layer < 3; layer++) {
      for (const ox of [-0.38, 0.38]) {
        for (const oz of [-0.28, 0.28]) {
          const box = new THREE.Mesh(boxGeo, oakMat);
          box.position.set(4.55 + ox, 0.25 + layer * 0.24, 2.55 + oz);
          box.castShadow = true;
          box.receiveShadow = true;
          box.visible = false;
          scene.add(box);
          stackedCoreBoxes.push(box);
        }
      }
    }

    // --- 4. Animated Yellow-Hardhat Geologists & Field Workers ---
    const workers: GeologistActor[] = [];
    const syncWorkers = () => {
      const target = Math.max(2, Math.min(6, propsRef.current.workerCount));
      while (workers.length < target) {
        const idx = workers.length;
        const rigTarget = rigSlots[idx % Math.max(1, drillRigs.length)];
        const w = createGeologistActor(
          geologistMats,
          new THREE.Vector3(rigTarget.x, 0, rigTarget.z + 1.15),
          new THREE.Vector3(1.55 + (idx % 2 === 0 ? -0.35 : 0.35), 0, 2.82),
          new THREE.Vector3(3.65, 0, 2.55 + (idx % 2 === 0 ? -0.22 : 0.22)),
          (idx * 0.39) % 1
        );
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    // --- Sandstone Drill Dust Puffs ---
    const puffs: DustPuff[] = [];
    const puffGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const puffBaseMat = new THREE.MeshStandardMaterial({
      color: 0xe6cda6,
      transparent: true,
      opacity: 0.65,
      roughness: 1,
    });
    const spawnDustPuff = (origin: THREE.Vector3) => {
      const m = new THREE.Mesh(puffGeo, puffBaseMat.clone());
      m.position.set(
        origin.x + (Math.random() - 0.5) * 0.35,
        0.24,
        origin.z + 0.62 + (Math.random() - 0.5) * 0.35
      );
      m.scale.setScalar(0.55 + Math.random() * 0.3);
      scene.add(m);
      puffs.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.55,
          0.75 + Math.random() * 0.45,
          (Math.random() - 0.5) * 0.55
        ),
        life: 0,
        maxLife: 1.25 + Math.random() * 0.45,
      });
    };

    // --- Screen Projection & Minimal Crisp Badges ---
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const drillLabelWorld = new THREE.Vector3(-2.35, 3.65, -1.65);
    const markLabelWorld = new THREE.Vector3(1.75, 2.85, 1.85);
    const stackPopupWorld = new THREE.Vector3(4.55, 1.45, 2.55);

    // --- Main Animation Loop ---
    let prevTime = performance.now();
    let dustAcc = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        markingLevel: mLvl,
        boostActive: boosted,
        rawCoreQueue: rawQ,
        activeMine: currMine,
      } = propsRef.current;

      const globalMult = boosted ? 2.0 : 1.0;

      // Dynamically tint mineral ore veins to active mine (Oltin / Mis / Temir)
      if (currMine === 'mis') {
        oreVeinMat.color.setHex(0xea7b3c);
        oreVeinMat.emissive.setHex(0x9a3412);
      } else if (currMine === 'temir') {
        oreVeinMat.color.setHex(0x88adc9);
        oreVeinMat.emissive.setHex(0x334155);
      } else {
        oreVeinMat.color.setHex(0xf5b82e);
        oreVeinMat.emissive.setHex(0xd97706);
      }

      syncRigs();
      syncWorkers();
      applyUpgradeVisualTier(benchGroup, mLvl);

      // Update visible stacked core boxes at loading zone
      const visibleBoxes = Math.min(stackedCoreBoxes.length, Math.max(2, rawQ));
      for (let i = 0; i < stackedCoreBoxes.length; i++) {
        stackedCoreBoxes[i].visible = i < visibleBoxes;
      }

      // Animate spinning & plunging drill rigs + dust puffs
      const rigTierLevel = Math.max(1, propsRef.current.rigCount + Math.floor((mLvl - 1) / 2));
      const drillSpeed = (1.0 + Math.max(0, propsRef.current.rigCount - 1) * 0.14) * globalMult;
      drillRigs.forEach((rig) => {
        applyUpgradeVisualTier(rig.group, rigTierLevel);
        rig.phase += dt * 2.2 * drillSpeed;
        const plunge = 0.5 + 0.5 * Math.sin(rig.phase);
        rig.rotaryHead.position.y = 1.45 + plunge * 1.05;
        rig.drillRod.position.y = 0.72 + plunge * 0.55;
        rig.drillRod.rotation.y += dt * 14.0 * globalMult;
      });

      dustAcc += dt * drillSpeed;
      if (dustAcc >= 0.42) {
        dustAcc = 0;
        const pick = drillRigs[Math.floor(Math.random() * drillRigs.length)];
        if (pick) spawnDustPuff(pick.pos);
      }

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
        p.mesh.scale.setScalar(0.55 + frac * 1.25);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.58;
      }

      // Update Geologists: Rig -> Markirovka Bench -> Loading Pallet Stack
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
          w.group.lookAt(1.55, 0, 1.85);
          w.t += dt * markSpeed * 1.15;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = -1.1 + Math.sin(now * 0.02) * 0.16;
          w.rightArm.rotation.x = -1.1 - Math.sin(now * 0.02) * 0.16;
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
            // Re-target next active rig smoothly
            const nextRig = drillRigs[(i + Math.floor(now / 1000)) % Math.max(1, drillRigs.length)];
            if (nextRig) {
              w.rigPos.set(nextRig.pos.x, 0, nextRig.pos.z + 1.15);
            }
            w.phase = 'toRig';
            w.t = 0;
          }
        }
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
      materials.add(puffBaseMat);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      dirtTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Unlockable Mine Selector Pill (Oltin / Mis / Temir) cleanly below RoomSwitcher */}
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
                  unlocked ? onSelectMine(mineId) : onUnlockMineOrOpenRazvedka(mineId)
                }
                className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition sm:px-3 sm:py-1 sm:text-xs ${
                  active
                    ? 'border border-amber-300/85 bg-amber-500/35 text-amber-50 shadow-sm'
                    : unlocked
                      ? 'border border-transparent text-amber-100/80 hover:bg-amber-400/15'
                      : canDirectBuy
                        ? 'border border-emerald-300/60 bg-emerald-700/35 text-emerald-100'
                        : 'border border-transparent text-amber-100/50 hover:bg-amber-400/10'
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

      {/* Minimal Crisp Stage Badges */}
      <div
        ref={drillLabelRef}
        id="badge-kon-drill"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-amber-300/65 bg-[#1e1710]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Burg‘ulash
      </div>
      <div
        ref={markLabelRef}
        id="badge-kon-markirovka"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-orange-300/65 bg-[#23170e]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-orange-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Markirovka
      </div>
    </div>
  );
}
