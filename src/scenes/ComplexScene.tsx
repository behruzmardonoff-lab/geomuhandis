import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isComplexRoomUnlocked, LOCKED_BAY_CATALOG } from '../game/bays';
import { SHIFT_DURATION_SECONDS } from '../game/economy';
import { formatMoney, isOmborFull, MAX_VISIBLE_TRUCKS } from '../game/state';
import { evaluateUnlockConditions, getBayUnlockTargetId } from '../game/unlockRules';
import type { ComplexRoomId, ExpandableBayId, GameState, StageId } from '../game/types';
import { buildKesishInterior } from './builders/kesishBuilder';
import {
  buildEritishInterior,
  buildGeologlarInterior,
  buildTahlilInterior,
} from './builders/labBuilder';
import { buildMaydalashInterior } from './builders/maydalashBuilder';
import { buildOmborInterior } from './builders/omborBuilder';
import {
  createBurstSystem,
  createDayNightRig,
  createMicroIconSystem,
  elasticScale,
  type BounceEntry,
} from './builders/juice';
import { createDashedZoneGroup, createSealedPouchMesh } from './builders/shared';

export interface ComplexSceneProps {
  state: GameState;
  selectedRoomId: ComplexRoomId | null;
  inspectorOpen: boolean;
  arbitrationPulseNonce?: number;
  /** Freezes all simulation/animation deltas (menu / title open). */
  paused?: boolean;
  /** Stage of an active breakdown event (🔧 bubble shows only while this is set). */
  breakdownStage?: StageId | null;
  onSelectRoom: (roomId: ComplexRoomId) => void;
  onKonProduced: (screenX: number, screenY: number) => void;
  onKesishProduced: (screenX: number, screenY: number) => void;
  onMaydalashProduced: (screenX: number, screenY: number) => void;
  onLabProduced: (screenX: number, screenY: number) => void;
  onTruckDelivery: () => void;
}

interface IndoorRoomDef {
  id: ComplexRoomId;
  plaqueNumber: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  unlockedFloorHex: string;
  plaquePos: [number, number];
  popupWorld: THREE.Vector3;
  bayId?: ExpandableBayId;
}

/**
 * Phase 7B Architecture:
 * 1) Main Building Footprint (16.8 × 12.6, X ∈ [-8.4, +8.4], Z ∈ [-6.3, +6.3]):
 *    - North Row (Z ∈ [-6.3, -1.6]):
 *        1. Kesish ([-8.4, 0.0], 8.4 × 4.7): 1 shared 105°C oven + 4 sawSlots
 *        3. Maydalash ([0.0, +8.4], 8.4 × 4.7): crusherSlots | Bo‘lgich | pulverizerSlots
 *    - Wide Central Corridor (Z ∈ [-1.6, +1.1], 16.8 × 2.7)
 *    - South Row (Z ∈ [+1.1, +6.3]):
 *        4. Geologlar xonasi ([-8.4, -4.4], 4.0 × 5.2): core logging & QA/QC accuracy team
 *        2. Markaziy Omborxona ([-4.4, +4.4], 8.8 × 5.2): dual-bay hub + YUK QABUL dock
 *        5. Ta’mir ustaxonasi ([+4.4, +8.4], 4.0 × 5.2, ONLY 1 locked bay)
 * 2) Road & Crossing Apron (Z ∈ [+7.68, +10.28])
 * 3) Separate Walled Laboratoriya Compound (X ∈ [-7.2, +7.2], Z ∈ [+10.65, +17.1])
 *    with front Darvoza gate at (0, 10.65) right across from Ombor + yellow 0.074 mm pouch trucks:
 *        6. Eritish xonasi ([-6.4, 0.0], Z ∈ [12.3, 16.6], 6.4 × 4.3): 3 furnaceSlots + operators
 *        7. Tahlil xonasi ([0.0, +6.4], Z ∈ [12.3, 16.6], 6.4 × 4.3): 3 analyzerSlots + scientists
 */
const INDOOR_ROOMS: IndoorRoomDef[] = [
  {
    id: 'kesish_1',
    plaqueNumber: '1',
    cx: -4.2,
    cz: -3.95,
    w: 8.4,
    d: 4.7,
    unlockedFloorHex: '#b8b2a6',
    plaquePos: [-7.85, -5.75],
    popupWorld: new THREE.Vector3(-4.2, 1.35, -3.95),
  },
  {
    id: 'ombor_1',
    plaqueNumber: '2',
    cx: 0.0,
    cz: 3.7,
    w: 8.8,
    d: 5.2,
    unlockedFloorHex: '#bfa98a',
    plaquePos: [-3.85, 1.72],
    popupWorld: new THREE.Vector3(0.0, 1.4, 3.7),
  },
  {
    id: 'maydalash_1',
    plaqueNumber: '3',
    cx: 4.2,
    cz: -3.95,
    w: 8.4,
    d: 4.7,
    unlockedFloorHex: '#aeb6bf',
    plaquePos: [0.55, -5.75],
    popupWorld: new THREE.Vector3(4.2, 1.35, -3.95),
  },
  {
    id: 'geologlar_xonasi',
    plaqueNumber: '4',
    cx: -6.4,
    cz: 3.7,
    w: 4.0,
    d: 5.2,
    unlockedFloorHex: '#d5e0d4',
    plaquePos: [-7.85, 1.72],
    popupWorld: new THREE.Vector3(-6.4, 1.35, 3.7),
  },
  {
    id: 'tamir_ustaxonasi',
    plaqueNumber: '5',
    cx: 6.4,
    cz: 3.7,
    w: 4.0,
    d: 5.2,
    unlockedFloorHex: '#b6bec6',
    plaquePos: [4.95, 1.72],
    popupWorld: new THREE.Vector3(6.4, 1.25, 3.7),
    bayId: 'tamir_ustaxonasi',
  },
  {
    id: 'lab_eritish',
    plaqueNumber: '6',
    cx: -3.2,
    cz: 14.45,
    w: 6.4,
    d: 4.3,
    unlockedFloorHex: '#dacbb8',
    plaquePos: [-5.85, 12.88],
    popupWorld: new THREE.Vector3(-3.2, 1.35, 14.45),
  },
  {
    id: 'lab_tahlil',
    plaqueNumber: '7',
    cx: 3.2,
    cz: 14.45,
    w: 6.4,
    d: 4.3,
    unlockedFloorHex: '#d5e4e8',
    plaquePos: [0.55, 12.88],
    popupWorld: new THREE.Vector3(3.2, 1.35, 14.45),
  },
];

interface CorridorWorker {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  waypoints: THREE.Vector3[];
  segIdx: number;
  segT: number;
  speed: number;
  bobOffset: number;
  requiredBay?: ExpandableBayId;
}

interface DeliveryTruck {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  cargoCrate: THREE.Mesh;
  x: number;
  dir: 1 | -1;
  z: number;
  speed: number;
  dockPause: number;
  unloadedThisTrip: boolean;
}

function createTiledFloorTexture(
  disposables: THREE.Texture[],
  baseHex: string,
  seamHex: string,
  tiles = 6
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const step = size / tiles;
  ctx.strokeStyle = seamHex;
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    const p = Math.round(i * step);
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  disposables.push(tex);
  return tex;
}

function createPlaqueTexture(disposables: THREE.Texture[], numText: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(74, 52, 37, 0.9)';
  ctx.beginPath();
  ctx.roundRect(10, 10, size - 20, size - 20, 22);
  ctx.fill();

  ctx.strokeStyle = '#e0b86b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 10, size - 20, size - 20, 22);
  ctx.stroke();

  ctx.fillStyle = '#fbf2df';
  ctx.font = '800 64px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numText, size / 2, size / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createLockedPriceFloorTexture(
  disposables: THREE.Texture[],
  priceText: string,
  affordable: boolean
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = affordable ? 'rgba(110, 231, 183, 0.44)' : 'rgba(226, 232, 240, 0.19)';
  ctx.lineWidth = 7;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.roundRect(28, 28, size - 56, size - 56, 44);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = affordable ? '#6ee7b7' : '#f6cf73';
  ctx.font = '800 94px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(priceText, size / 2, 332);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createBannerSignTexture(
  disposables: THREE.Texture[],
  text: string,
  bgHex = '#f5efe2',
  borderHex = '#5a3d2b',
  textHex = '#2d241c',
  fontSize = 66
): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.fillStyle = textHex;
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function ComplexScene({
  state,
  selectedRoomId,
  inspectorOpen,
  arbitrationPulseNonce,
  paused = false,
  breakdownStage,
  onSelectRoom,
  onKonProduced,
  onKesishProduced,
  onMaydalashProduced,
  onLabProduced,
  onTruckDelivery,
}: ComplexSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    state,
    selectedRoomId,
    inspectorOpen,
    arbitrationPulseNonce,
    paused,
    breakdownStage,
    onSelectRoom,
    onKonProduced,
    onKesishProduced,
    onMaydalashProduced,
    onLabProduced,
    onTruckDelivery,
  });
  propsRef.current = {
    state,
    selectedRoomId,
    inspectorOpen,
    arbitrationPulseNonce,
    paused,
    breakdownStage,
    onSelectRoom,
    onKonProduced,
    onKesishProduced,
    onMaydalashProduced,
    onLabProduced,
    onTruckDelivery,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const disposableTextures: THREE.Texture[] = [];

    // --- Renderer: Clean, Bright Daylight Isometric Standard ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b434f');

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // --- True Isometric ~26.5° Yaw Camera & Clamped Touch Pan / Pinch-Zoom ---
    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      220
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.minPolarAngle = 0.44;
    controls.maxPolarAngle = 1.02;
    controls.minAzimuthAngle = -0.15;
    controls.maxAzimuthAngle = 0.95;
    controls.minDistance = 10.5;
    controls.maxDistance = 76;
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    const overviewTarget = new THREE.Vector3(0.0, 0.2, 4.35);
    // ~26.6° yaw: frames Main Building + Road + Separate Walled Laboratoriya Compound together!
    const overviewOffset = new THREE.Vector3(20.5, 42.5, 41.0);

    const updateOverviewFraming = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 44;
        overviewOffset.set(20.6, 43.2, 41.2);
        controls.maxDistance = 76;
      } else if (aspect < 1.1) {
        camera.fov = 38;
        overviewOffset.set(16.2, 33.2, 32.4);
        controls.maxDistance = 62;
      } else {
        camera.fov = 35;
        overviewOffset.set(14.8, 29.8, 29.6);
        controls.maxDistance = 58;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    updateOverviewFraming();
    controls.target.copy(overviewTarget);
    camera.position.copy(overviewTarget).add(overviewOffset);
    controls.update();

    const desiredTarget = overviewTarget.clone();
    const desiredOffset = overviewOffset.clone();
    let cameraEasing = false;
    let lastFocusedKey = '';

    const cancelAutoEase = () => {
      cameraEasing = false;
    };
    controls.addEventListener('start', cancelAutoEase);

    // --- Bright, Inviting Daylight Lighting ---
    const ambientLight = new THREE.AmbientLight(0xfff8ee, 0.42);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0xb8a892, 0.76);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff3dc, 1.56);
    sunLight.position.set(16, 28, 20);
    sunLight.target.position.set(0, 0, 4.5);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 84;
    const sc = 18.5;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xa3d4f5, 0.45);
    rimLight.position.set(-14, 10, -10);
    scene.add(rimLight);

    // --- 1. Exterior Yard (#a89f91), Green Lawn Strips, Covered YUK QABUL Canopy Dock & Asphalt Road ---
    const yardTex = createTiledFloorTexture(disposableTextures, '#a89f91', '#9a9082', 8);
    yardTex.repeat.set(8, 8);

    const yardSlab = new THREE.Mesh(
      new THREE.BoxGeometry(26.4, 0.3, 28.0),
      new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.9 })
    );
    yardSlab.position.set(0, -0.15, 5.2);
    yardSlab.receiveShadow = true;
    scene.add(yardSlab);

    // Building concrete foundation plinth (17.08 × 12.88 under exact 16.8 × 12.6 building)
    const foundationMesh = new THREE.Mesh(
      new THREE.BoxGeometry(17.08, 0.08, 12.88),
      new THREE.MeshStandardMaterial({ color: '#7e7568', roughness: 0.85 })
    );
    foundationMesh.position.set(0, 0.02, 0.0);
    foundationMesh.receiveShadow = true;
    scene.add(foundationMesh);

    // Front sidewalk, landscaped green grass strips & raised curb (Z ∈ [+6.3, +7.65])
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#cfc8bc', roughness: 0.86 });
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.07, 1.38), sidewalkMat);
    sidewalk.position.set(0, 0.035, 6.99);
    sidewalk.receiveShadow = true;
    scene.add(sidewalk);

    const lawnMat = new THREE.MeshStandardMaterial({ color: '#8ab868', roughness: 0.88 });
    for (const lx of [-5.55, 5.55]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.88), lawnMat);
      lawn.position.set(lx, 0.042, 6.98);
      lawn.receiveShadow = true;
      scene.add(lawn);
    }

    const curbMat = new THREE.MeshStandardMaterial({ color: '#b6afa2', roughness: 0.82 });
    const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.09, 0.16), curbMat);
    frontCurb.position.set(0, 0.045, 7.68);
    frontCurb.receiveShadow = true;
    scene.add(frontCurb);

    // Asphalt street in front (Z ∈ [+7.68, +10.28]) + painted lane dashes + crossing driveway into Lab Darvoza
    const asphaltRoad = new THREE.Mesh(
      new THREE.BoxGeometry(26.4, 0.04, 2.6),
      new THREE.MeshStandardMaterial({ color: '#353b43', roughness: 0.92 })
    );
    asphaltRoad.position.set(0, 0.02, 8.98);
    asphaltRoad.receiveShadow = true;
    scene.add(asphaltRoad);

    // Split south curb with driveway opening directly aligned with Lab Darvoza gate (X ∈ [-1.5, +1.5])
    const southCurbLeft = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.09, 0.22), curbMat);
    southCurbLeft.position.set(-7.35, 0.045, 10.35);
    const southCurbRight = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.09, 0.22), curbMat);
    southCurbRight.position.set(7.35, 0.045, 10.35);
    scene.add(southCurbLeft, southCurbRight);

    // Concrete Lab Driveway Apron bridging Road (Z=10.2) -> Darvoza Gate (Z=10.65) -> Lab Unloading Pad
    const labDriveway = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.055, 2.15),
      new THREE.MeshStandardMaterial({ color: '#b8b2a7', roughness: 0.86 })
    );
    labDriveway.position.set(0, 0.032, 11.15);
    labDriveway.receiveShadow = true;
    scene.add(labDriveway);

    const dashMat = new THREE.MeshStandardMaterial({ color: '#f1c644', roughness: 0.65 });
    const dashGeo = new THREE.BoxGeometry(0.95, 0.015, 0.11);
    for (let dx = -11.5; dx <= 11.5; dx += 2.1) {
      if (Math.abs(dx) < 1.2) continue;
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(dx, 0.048, 8.98);
      scene.add(dash);
    }

    // Covered YUK QABUL Loading Canopy Roof + Fixed Architectural Signboard + Pallets
    const oakMat = new THREE.MeshStandardMaterial({ color: '#b87b3b', roughness: 0.78 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#3b4450', roughness: 0.6, metalness: 0.3 });
    const canopyRoofMat = new THREE.MeshStandardMaterial({ color: '#5d6773', roughness: 0.62, metalness: 0.24 });

    const dockCanopy = new THREE.Group();
    dockCanopy.position.set(0, 0.07, 6.92);

    // Safety-yellow dashed dock apron
    const dockZone = createDashedZoneGroup(3.6, 1.12);
    dockCanopy.add(dockZone);

    // 4 steel support posts holding corrugated canopy awning
    const canopyPostGeo = new THREE.BoxGeometry(0.1, 1.32, 0.1);
    for (const px of [-1.75, 1.75]) {
      for (const pz of [-0.5, 0.48]) {
        const post = new THREE.Mesh(canopyPostGeo, darkSteelMat);
        post.position.set(px, 0.66, pz);
        post.castShadow = true;
        dockCanopy.add(post);
      }
    }

    const canopySlab = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.1, 1.24), canopyRoofMat);
    canopySlab.position.set(0, 1.35, 0.0);
    canopySlab.rotation.x = 0.08;
    canopySlab.castShadow = true;
    dockCanopy.add(canopySlab);

    // Corrugated ribs on canopy roof
    for (let rx = -1.7; rx <= 1.7; rx += 0.34) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 1.22), darkSteelMat);
      rib.position.set(rx, 1.41, 0.0);
      rib.rotation.x = 0.08;
      dockCanopy.add(rib);
    }

    // Fixed Crisp Framed YUK QABUL Signboard mounted atop front of canopy (never occluded by trucks!)
    const signTex = createBannerSignTexture(disposableTextures, 'YUK QABUL');
    const signBacking = new THREE.Mesh(
      new THREE.BoxGeometry(2.18, 0.62, 0.1),
      new THREE.MeshStandardMaterial({ color: '#5a3d2b', roughness: 0.65 })
    );
    signBacking.position.set(0, 1.68, 0.56);
    signBacking.castShadow = true;
    dockCanopy.add(signBacking);

    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.06, 0.54),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signFace.position.set(0, 1.68, 0.615);
    dockCanopy.add(signFace);

    // Stacked incoming raw core crates under YUK QABUL canopy
    for (const [cx, cy, cz] of [
      [-1.25, 0.16, -0.15],
      [-1.25, 0.44, -0.15],
      [-0.82, 0.16, -0.15],
      [1.22, 0.16, -0.15],
      [1.22, 0.44, -0.15],
    ] as [number, number, number][]) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.26, 0.34),
        new THREE.MeshStandardMaterial({ color: '#cfa065', roughness: 0.75 })
      );
      crate.position.set(cx, cy, cz);
      crate.castShadow = true;
      dockCanopy.add(crate);
    }

    scene.add(dockCanopy);

    // Stylized Faceted Low-Poly Green Trees along front lawn, side yard & Lab compound corners
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a5234', roughness: 0.88 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: '#56a65d', roughness: 0.78 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: '#408c49', roughness: 0.8 });

    const addStylizedTree = (tx: number, tz: number, scale = 1.0) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.68, 7), trunkMat);
      trunk.position.y = 0.34;
      trunk.castShadow = true;
      g.add(trunk);

      const crownLower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), leafMatA);
      crownLower.position.y = 0.88;
      crownLower.castShadow = true;
      g.add(crownLower);

      const crownTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leafMatB);
      crownTop.position.set(0.08, 1.26, -0.05);
      crownTop.castShadow = true;
      g.add(crownTop);

      g.position.set(tx, 0.06, tz);
      g.scale.setScalar(scale);
      scene.add(g);
    };

    addStylizedTree(-6.9, 6.98, 0.92);
    addStylizedTree(-4.2, 6.98, 0.82);
    addStylizedTree(4.2, 6.98, 0.82);
    addStylizedTree(6.9, 6.98, 0.92);
    addStylizedTree(-9.9, -2.8, 1.02);
    addStylizedTree(9.9, -2.8, 1.02);
    addStylizedTree(-8.6, 13.8, 0.95);
    addStylizedTree(8.6, 13.8, 0.95);

    // --- 2. Wide Central Walkway Corridor (#4a5560, full-width 16.8 × 2.7 at Z = -0.25) ---
    const corridorTex = createTiledFloorTexture(disposableTextures, '#455462', '#3b4854', 6);
    corridorTex.repeat.set(10, 2);
    const corridorMat = new THREE.MeshStandardMaterial({ map: corridorTex, roughness: 0.84 });

    const mainCorridor = new THREE.Mesh(new THREE.BoxGeometry(16.76, 0.05, 2.7), corridorMat);
    mainCorridor.position.set(0, 0.045, -0.25);
    mainCorridor.receiveShadow = true;
    scene.add(mainCorridor);

    const runnerMat = new THREE.MeshStandardMaterial({ color: '#526373', roughness: 0.82 });
    const mainRunner = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.01, 1.05), runnerMat);
    mainRunner.position.set(0, 0.071, -0.25);
    mainRunner.receiveShadow = true;
    scene.add(mainRunner);

    // --- 3. Nine Symmetrical Indoor Rooms: Floors,Plaques, Locked Decals & Hitboxes ---
    const lockedDarkTex = createTiledFloorTexture(disposableTextures, '#262a31', '#2f353e', 5);
    const lockedFloorMat = new THREE.MeshStandardMaterial({ map: lockedDarkTex, roughness: 0.92 });
    const hitboxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const selectionGoldMat = new THREE.MeshStandardMaterial({
      color: '#f5b82e',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });

    const roomUnlockedFloorMats: Record<string, THREE.MeshStandardMaterial> = {};
    const roomFloorMeshes: Record<string, THREE.Mesh> = {};
    const roomUnlockedPlaques: Record<string, THREE.Mesh> = {};
    const roomLockedGroups: Record<
      string,
      {
        group: THREE.Group;
        decalMat: THREE.MeshBasicMaterial;
        padlockBodyMat: THREE.MeshStandardMaterial;
        lastAffordable: boolean;
        costText: string;
      }
    > = {};
    const roomMachineGroups: Record<string, THREE.Group> = {};
    const roomSelectionFrames: Record<string, THREE.Group> = {};
    const roomHitboxes: { roomId: ComplexRoomId; mesh: THREE.Mesh }[] = [];

    INDOOR_ROOMS.forEach((def) => {
      const tileTex = createTiledFloorTexture(disposableTextures, def.unlockedFloorHex, '#989082', 6);
      tileTex.repeat.set(Math.max(1, Math.round(def.w / 1.6)), Math.max(1, Math.round(def.d / 1.6)));

      const unlockedMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85 });
      roomUnlockedFloorMats[def.id] = unlockedMat;

      const isUnlockedInit = isComplexRoomUnlocked(propsRef.current.state, def.id);
      const floorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(def.w - 0.04, 0.05, def.d - 0.04),
        isUnlockedInit ? unlockedMat : lockedFloorMat
      );
      floorMesh.position.set(def.cx, 0.045, def.cz);
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);
      roomFloorMeshes[def.id] = floorMesh;

      // Flat floor room number plaque (1..9)
      const plaqueTex = createPlaqueTexture(disposableTextures, def.plaqueNumber);
      const plaqueMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.56),
        new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
      );
      plaqueMesh.rotation.x = -Math.PI / 2;
      plaqueMesh.position.set(def.plaquePos[0], 0.075, def.plaquePos[1]);
      plaqueMesh.visible = isUnlockedInit;
      scene.add(plaqueMesh);
      roomUnlockedPlaques[def.id] = plaqueMesh;

      // Golden selection perimeter frame
      const frameGroup = new THREE.Group();
      const fw = def.w - 0.24;
      const fd = def.d - 0.24;
      const barT = 0.08;
      const nBar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.02, barT), selectionGoldMat);
      nBar.position.set(def.cx, 0.079, def.cz - fd / 2);
      const sBar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.02, barT), selectionGoldMat);
      sBar.position.set(def.cx, 0.079, def.cz + fd / 2);
      const wBar = new THREE.Mesh(new THREE.BoxGeometry(barT, 0.02, fd), selectionGoldMat);
      wBar.position.set(def.cx - fw / 2, 0.079, def.cz);
      const eBar = new THREE.Mesh(new THREE.BoxGeometry(barT, 0.02, fd), selectionGoldMat);
      eBar.position.set(def.cx + fw / 2, 0.079, def.cz);
      frameGroup.add(nBar, sBar, wBar, eBar);
      frameGroup.visible = propsRef.current.selectedRoomId === def.id;
      scene.add(frameGroup);
      roomSelectionFrames[def.id] = frameGroup;

      // Locked Room Flat 3D Matte Padlock + Single-Line Floor Price CanvasTexture
      const lockedInfo = LOCKED_BAY_CATALOG[def.id];
      if (lockedInfo) {
        const lockGroup = new THREE.Group();
        const costText = formatMoney(lockedInfo.cost);
        const initTarget = getBayUnlockTargetId(def.id);
        const initAfford = initTarget
          ? evaluateUnlockConditions(propsRef.current.state, initTarget).allMet
          : propsRef.current.state.cash >= lockedInfo.cost;
        const decalTex = createLockedPriceFloorTexture(disposableTextures, costText, initAfford);

        const decalSize = Math.min(def.w, def.d) * 0.76;
        const decalZ = def.cz - 0.14;
        const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true });
        const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(decalSize, decalSize), decalMat);
        decalPlane.rotation.x = -Math.PI / 2;
        decalPlane.position.set(def.cx, 0.074, decalZ);
        lockGroup.add(decalPlane);

        const padlockScale = Math.min(1.0, Math.min(def.w, def.d) / 3.3);
        const padlockToken = new THREE.Group();
        const padlockBodyMat = new THREE.MeshStandardMaterial({
          color: initAfford ? '#6ee7b7' : '#e2e8f0',
          roughness: 0.55,
          metalness: 0.12,
        });
        const padBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.48), padlockBodyMat);
        padBody.position.set(0, 0.045, 0.05);
        padBody.castShadow = true;
        padlockToken.add(padBody);

        const keyhole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.1, 10),
          new THREE.MeshStandardMaterial({ color: '#1e242b', roughness: 0.9 })
        );
        keyhole.position.set(0, 0.05, 0.05);
        padlockToken.add(keyhole);

        const shackle = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.045, 8, 18, Math.PI),
          padlockBodyMat
        );
        shackle.rotation.x = -Math.PI / 2;
        shackle.position.set(0, 0.045, -0.18);
        shackle.castShadow = true;
        padlockToken.add(shackle);

        padlockToken.scale.setScalar(padlockScale);
        padlockToken.position.set(def.cx, 0.075, decalZ - decalSize * 0.13);
        lockGroup.add(padlockToken);

        lockGroup.visible = !isUnlockedInit;
        scene.add(lockGroup);
        roomLockedGroups[def.id] = {
          group: lockGroup,
          decalMat,
          padlockBodyMat,
          lastAffordable: initAfford,
          costText,
        };
      }

      const mGroup = new THREE.Group();
      mGroup.position.set(def.cx, 0.07, def.cz);
      mGroup.visible = isUnlockedInit;
      scene.add(mGroup);
      roomMachineGroups[def.id] = mGroup;

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(def.w - 0.16, 1.2, def.d - 0.16),
        hitboxMat
      );
      hitMesh.position.set(def.cx, 0.6, def.cz);
      scene.add(hitMesh);
      roomHitboxes.push({ roomId: def.id, mesh: hitMesh });
    });

    // --- 4. Thin Warm Cutaway Walls (thickness: 0.14, cream #dfd3be + dark walnut #5a3d2b cap & real door frames) ---
    const wallGroup = new THREE.Group();
    scene.add(wallGroup);

    const WALL_T = 0.14;
    const WALL_CAP_H = 0.08;

    const creamWallMat = new THREE.MeshStandardMaterial({ color: '#dfd3be', roughness: 0.8 });
    const walnutCapMat = new THREE.MeshStandardMaterial({ color: '#5a3d2b', roughness: 0.62 });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: '#9a8268', roughness: 0.78 });
    const thresholdMat = new THREE.MeshStandardMaterial({ color: '#636d78', roughness: 0.72 });

    const addSolidWallSegment = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      bodyH = 1.45
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.04) return;
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const isHoriz = Math.abs(dx) >= Math.abs(dz);
      const sx = isHoriz ? len + WALL_T : WALL_T;
      const sz = isHoriz ? WALL_T : len + WALL_T;

      const body = new THREE.Mesh(new THREE.BoxGeometry(sx, bodyH, sz), creamWallMat);
      body.position.set(midX, 0.07 + bodyH * 0.5, midZ);
      body.castShadow = true;
      body.receiveShadow = true;
      wallGroup.add(body);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(sx + 0.01, 0.07, sz + 0.01),
        baseboardMat
      );
      base.position.set(midX, 0.105, midZ);
      wallGroup.add(base);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(sx + 0.025, WALL_CAP_H, sz + 0.025),
        walnutCapMat
      );
      cap.position.set(midX, 0.07 + bodyH + WALL_CAP_H * 0.5, midZ);
      cap.castShadow = true;
      wallGroup.add(cap);
    };

    interface DoorSpec {
      pos: number;
      width: number;
    }

    const addWallWithDoors = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      doors: DoorSpec[] = [],
      bodyH = 1.12,
      doorFrameH?: number
    ) => {
      const doorH = doorFrameH ?? Math.max(0.84, bodyH - 0.16);
      const frameCapH = Math.max(bodyH, doorH + 0.08);
      const isHoriz = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
      const sorted = [...doors].sort((a, b) => a.pos - b.pos);

      if (isHoriz) {
        const z = z1;
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        let cursor = minX;

        sorted.forEach((d) => {
          const dLeft = d.pos - d.width * 0.5;
          const dRight = d.pos + d.width * 0.5;
          if (dLeft > cursor + 0.04) {
            addSolidWallSegment(cursor, z, dLeft, z, bodyH);
          }

          const jambGeo = new THREE.BoxGeometry(0.07, doorH, WALL_T + 0.035);
          const leftJamb = new THREE.Mesh(jambGeo, walnutCapMat);
          leftJamb.position.set(dLeft + 0.02, 0.07 + doorH * 0.5, z);
          leftJamb.castShadow = true;
          const rightJamb = new THREE.Mesh(jambGeo, walnutCapMat);
          rightJamb.position.set(dRight - 0.02, 0.07 + doorH * 0.5, z);
          rightJamb.castShadow = true;
          wallGroup.add(leftJamb, rightJamb);

          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(d.width + 0.06, 0.06, WALL_T + 0.04),
            walnutCapMat
          );
          lintel.position.set(d.pos, 0.07 + doorH + 0.03, z);
          wallGroup.add(lintel);

          const transomH = frameCapH - doorH - 0.06;
          if (transomH > 0.03) {
            const transom = new THREE.Mesh(
              new THREE.BoxGeometry(d.width, transomH, WALL_T),
              creamWallMat
            );
            transom.position.set(d.pos, 0.07 + doorH + 0.06 + transomH * 0.5, z);
            wallGroup.add(transom);
          }

          const topCap = new THREE.Mesh(
            new THREE.BoxGeometry(d.width + 0.05, WALL_CAP_H, WALL_T + 0.03),
            walnutCapMat
          );
          topCap.position.set(d.pos, 0.07 + frameCapH + WALL_CAP_H * 0.5, z);
          wallGroup.add(topCap);

          const threshold = new THREE.Mesh(
            new THREE.BoxGeometry(d.width - 0.04, 0.015, WALL_T + 0.06),
            thresholdMat
          );
          threshold.position.set(d.pos, 0.072, z);
          wallGroup.add(threshold);

          cursor = dRight;
        });

        if (maxX > cursor + 0.04) {
          addSolidWallSegment(cursor, z, maxX, z, bodyH);
        }
      } else {
        const x = x1;
        const minZ = Math.min(z1, z2);
        const maxZ = Math.max(z1, z2);
        let cursor = minZ;

        sorted.forEach((d) => {
          const dTop = d.pos - d.width * 0.5;
          const dBot = d.pos + d.width * 0.5;
          if (dTop > cursor + 0.04) {
            addSolidWallSegment(x, cursor, x, dTop, bodyH);
          }

          const jambGeo = new THREE.BoxGeometry(WALL_T + 0.035, doorH, 0.07);
          const topJamb = new THREE.Mesh(jambGeo, walnutCapMat);
          topJamb.position.set(x, 0.07 + doorH * 0.5, dTop + 0.02);
          topJamb.castShadow = true;
          const botJamb = new THREE.Mesh(jambGeo, walnutCapMat);
          botJamb.position.set(x, 0.07 + doorH * 0.5, dBot - 0.02);
          botJamb.castShadow = true;
          wallGroup.add(topJamb, botJamb);

          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(WALL_T + 0.04, 0.06, d.width + 0.06),
            walnutCapMat
          );
          lintel.position.set(x, 0.07 + doorH + 0.03, d.pos);
          wallGroup.add(lintel);

          const transomH = frameCapH - doorH - 0.06;
          if (transomH > 0.03) {
            const transom = new THREE.Mesh(
              new THREE.BoxGeometry(WALL_T, transomH, d.width),
              creamWallMat
            );
            transom.position.set(x, 0.07 + doorH + 0.06 + transomH * 0.5, d.pos);
            wallGroup.add(transom);
          }

          const topCap = new THREE.Mesh(
            new THREE.BoxGeometry(WALL_T + 0.03, WALL_CAP_H, d.width + 0.05),
            walnutCapMat
          );
          topCap.position.set(x, 0.07 + frameCapH + WALL_CAP_H * 0.5, d.pos);
          wallGroup.add(topCap);

          const threshold = new THREE.Mesh(
            new THREE.BoxGeometry(WALL_T + 0.06, 0.015, d.width - 0.04),
            thresholdMat
          );
          threshold.position.set(x, 0.072, d.pos);
          wallGroup.add(threshold);

          cursor = dBot;
        });

        if (maxZ > cursor + 0.04) {
          addSolidWallSegment(x, cursor, x, maxZ, bodyH);
        }
      }
    };

    // Outer Rectangular Perimeter Walls of Main Building (Exact 16.8 × 12.6: X ∈ [-8.4, +8.4], Z ∈ [-6.3, +6.3])
    // Tall back North & West diorama walls; sleek low cutaway East & South parapet walls for ~26.5° yaw!
    addWallWithDoors(-8.4, -6.3, 8.4, -6.3, [], 1.5); // North back wall
    addWallWithDoors(-8.4, -6.3, -8.4, 6.3, [], 1.42); // West back-left wall
    addWallWithDoors(8.4, -6.3, 8.4, 6.3, [], 0.38); // East front-right cutaway wall
    // South front cutaway wall with WIDE direct YUK QABUL -> Ombor double loading bay doors!
    addWallWithDoors(-8.4, 6.3, 8.4, 6.3, [{ pos: 0.0, width: 2.35 }], 0.38, 1.08);

    // North Row Interior Partition (Kesish | Maydalash) & North Corridor Wall (Z = -1.6)
    addWallWithDoors(0.0, -6.3, 0.0, -1.6, [], 1.02);
    addWallWithDoors(
      -8.4,
      -1.6,
      8.4,
      -1.6,
      [
        { pos: -4.2, width: 1.15 }, // Kesish corridor door
        { pos: 4.2, width: 1.15 }, // Maydalash corridor door
      ],
      0.92,
      0.86
    );

    // South Corridor Wall (Z = +1.1): Geologlar xonasi | Markaziy Omborxona | Ta’mir ustaxonasi
    addWallWithDoors(
      -8.4,
      1.1,
      8.4,
      1.1,
      [
        { pos: -6.4, width: 1.05 }, // Geologlar xonasi corridor door
        { pos: 0.0, width: 2.25 }, // Markaziy Omborxona wide double hub door
        { pos: 6.4, width: 1.05 }, // Ta’mir ustaxonasi corridor door
      ],
      0.78,
      0.84
    );

    // South Row Interior Partitions (Z ∈ [+1.1, +6.3]) with direct Ombor <-> Geologlar / Ta’mir pass-through doorways!
    addWallWithDoors(-4.4, 1.1, -4.4, 6.3, [{ pos: 4.4, width: 1.02 }], 0.9, 0.84);
    addWallWithDoors(4.4, 1.1, 4.4, 6.3, [{ pos: 4.4, width: 1.02 }], 0.9, 0.84);

    // --- 4B. Separate Walled LABORATORIYA Compound Across Road from Ombor (X ∈ [-7.2, +7.2], Z ∈ [+10.65, +17.1]) ---
    const labCompoundTex = createTiledFloorTexture(disposableTextures, '#c2c8ce', '#aeb5bc', 8);
    labCompoundTex.repeat.set(6, 3);
    const labCompoundSlab = new THREE.Mesh(
      new THREE.BoxGeometry(14.56, 0.07, 6.56),
      new THREE.MeshStandardMaterial({ map: labCompoundTex, roughness: 0.86 })
    );
    labCompoundSlab.position.set(0, 0.03, 13.88);
    labCompoundSlab.receiveShadow = true;
    scene.add(labCompoundSlab);

    // Compound Perimeter Security Wall (Slate-Concrete Walls + Teal/Steel Trim Cap + Front DARVOZA Gate at X = 0, Z = 10.65)
    const compoundWallMat = new THREE.MeshStandardMaterial({ color: '#6b7580', roughness: 0.78 });
    const compoundCapMat = new THREE.MeshStandardMaterial({ color: '#2c7a7b', roughness: 0.55, metalness: 0.16 });
    const addCompoundFence = (x1: number, z1: number, x2: number, z2: number, h = 0.92) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return;
      const isH = Math.abs(dx) >= Math.abs(dz);
      const t = 0.16;
      const sx = isH ? len + t : t;
      const sz = isH ? t : len + t;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), compoundWallMat);
      wall.position.set((x1 + x2) * 0.5, 0.06 + h * 0.5, (z1 + z2) * 0.5);
      wall.castShadow = true;
      wall.receiveShadow = true;
      wallGroup.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.03, 0.08, sz + 0.03), compoundCapMat);
      cap.position.set((x1 + x2) * 0.5, 0.06 + h + 0.04, (z1 + z2) * 0.5);
      wallGroup.add(cap);
    };

    // North perimeter wall with wide 2.8-unit Front Gate (Darvoza) centered at X = 0!
    addCompoundFence(-7.2, 10.65, -1.45, 10.65, 0.96);
    addCompoundFence(1.45, 10.65, 7.2, 10.65, 0.96);
    addCompoundFence(-7.2, 10.65, -7.2, 17.1, 0.92); // West compound wall
    addCompoundFence(7.2, 10.65, 7.2, 17.1, 0.42); // East cutaway compound wall
    addCompoundFence(-7.2, 17.1, 7.2, 17.1, 0.42); // South cutaway compound wall

    // Front Gate (DARVOZA) Steel Arch + Gate Piers + Open Sliding Gate Wings + Signboard!
    const darvozaGroup = new THREE.Group();
    darvozaGroup.position.set(0, 0.06, 10.65);

    const pierGeo = new THREE.BoxGeometry(0.32, 1.55, 0.32);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#ffcf40',
      emissive: '#f59e0b',
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    for (const px of [-1.48, 1.48]) {
      const pier = new THREE.Mesh(pierGeo, darkSteelMat);
      pier.position.set(px, 0.775, 0);
      pier.castShadow = true;
      darvozaGroup.add(pier);

      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), beaconMat);
      beacon.position.set(px, 1.62, 0);
      darvozaGroup.add(beacon);

      // Open sliding yellow gate wing tucked neatly beside each pier
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.84, 0.07),
        new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.48, metalness: 0.2 })
      );
      wing.position.set(px > 0 ? px + 0.62 : px - 0.62, 0.44, 0.12);
      wing.castShadow = true;
      darvozaGroup.add(wing);
    }

    // Overhead Darvoza arch lintel & crisp LABORATORIYA · DARVOZA signboard (double-sided for isometric view)
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.16, 0.22), darkSteelMat);
    archBeam.position.set(0, 1.52, 0);
    archBeam.castShadow = true;
    darvozaGroup.add(archBeam);

    const labSignTex = createBannerSignTexture(
      disposableTextures,
      'LABORATORIYA',
      '#e9f5f5',
      '#2c7a7b',
      '#164e53',
      58
    );
    const labSignBacking = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.56, 0.12), compoundCapMat);
    labSignBacking.position.set(0, 1.84, 0);
    labSignBacking.castShadow = true;
    darvozaGroup.add(labSignBacking);

    const labSignFront = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 0.46),
      new THREE.MeshBasicMaterial({ map: labSignTex })
    );
    labSignFront.position.set(0, 1.84, 0.065);
    darvozaGroup.add(labSignFront);

    const labSignBack = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 0.46),
      new THREE.MeshBasicMaterial({ map: labSignTex })
    );
    labSignBack.position.set(0, 1.84, -0.065);
    labSignBack.rotation.y = Math.PI;
    darvozaGroup.add(labSignBack);

    scene.add(darvozaGroup);

    // Lab Courtyard 0.074 mm Sample Pouch Unloading Zone right inside Darvoza gate
    const labUnloadZone = createDashedZoneGroup(2.5, 1.25, 0x2c7a7b);
    labUnloadZone.position.set(0, 0.07, 11.48);
    scene.add(labUnloadZone);

    // Twin-Room Laboratoriya Cutaway Building Walls (X ∈ [-6.4, +6.4], Z ∈ [+12.3, +16.6])
    // North entry wall with doors into Eritish xonasi (-3.2) and Tahlil xonasi (+3.2)
    addWallWithDoors(
      -6.4,
      12.3,
      6.4,
      12.3,
      [
        { pos: -3.2, width: 1.18 }, // Eritish xonasi entrance
        { pos: 3.2, width: 1.18 }, // Tahlil xonasi entrance
      ],
      1.35,
      0.92
    );
    addWallWithDoors(-6.4, 12.3, -6.4, 16.6, [], 1.32); // West Lab wall
    addWallWithDoors(6.4, 12.3, 6.4, 16.6, [], 0.36); // East cutaway Lab wall
    addWallWithDoors(-6.4, 16.6, 6.4, 16.6, [], 0.36); // South cutaway Lab wall
    // Interior divider between Eritish xonasi (left) and Tahlil xonasi (right) with pass-through door!
    addWallWithDoors(0.0, 12.3, 0.0, 16.6, [{ pos: 15.1, width: 1.05 }], 0.92, 0.84);

    // --- 5. Mount FULL High-Detail 3D Room Assemblies Inside Every Room! ---
    const kesish1Assembly = buildKesishInterior(disposableTextures, 0.5);
    kesish1Assembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.kesish_1.add(kesish1Assembly.group);

    const ombor1Assembly = buildOmborInterior(disposableTextures, 0.5);
    ombor1Assembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.ombor_1.add(ombor1Assembly.group);

    const maydalash1Assembly = buildMaydalashInterior(disposableTextures, 0.5);
    maydalash1Assembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.maydalash_1.add(maydalash1Assembly.group);

    const geologlarAssembly = buildGeologlarInterior(disposableTextures, 0.5);
    geologlarAssembly.group.position.set(0.0, 0, 0.08);
    roomMachineGroups.geologlar_xonasi.add(geologlarAssembly.group);

    const eritishAssembly = buildEritishInterior(disposableTextures, 0.48);
    eritishAssembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.lab_eritish.add(eritishAssembly.group);

    const tahlilAssembly = buildTahlilInterior(disposableTextures, 0.48);
    tahlilAssembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.lab_tahlil.add(tahlilAssembly.group);

    // Detailed Ta’mir ustaxonasi (ONLY 1 Workshop: South-Right Bay with Tool Chests, Diagnostic Bench, Spare Saw Blade)
    {
      const g = roomMachineGroups.tamir_ustaxonasi;
      const mechZone = createDashedZoneGroup(2.85, 3.85);
      g.add(mechZone);

      const redChestMat = new THREE.MeshStandardMaterial({ color: '#c53030', roughness: 0.48 });
      const steelMat = new THREE.MeshStandardMaterial({ color: '#55606e', roughness: 0.52, metalness: 0.26 });
      const silverMat = new THREE.MeshStandardMaterial({ color: '#dce3ea', roughness: 0.28, metalness: 0.65 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.4 });

      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 1.24), redChestMat);
      chest.position.set(-0.95, 0.39, -0.95);
      chest.castShadow = true;
      g.add(chest);
      for (const dy of [0.18, 0.39, 0.6]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.94), silverMat);
        handle.position.set(-0.62, dy, -0.95);
        g.add(handle);
      }

      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 1.65), steelMat);
      bench.position.set(0.82, 0.26, -0.35);
      bench.castShadow = true;
      g.add(bench);
      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 1.72), oakMat);
      benchTop.position.set(0.82, 0.55, -0.35);
      g.add(benchTop);

      // Spare diamond saw blade & yellow motor housing on diagnostic bench
      const spareBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), silverMat);
      spareBlade.position.set(0.82, 0.6, -0.75);
      g.add(spareBlade);
      const spareMotor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.32), yellowMat);
      spareMotor.position.set(0.82, 0.69, 0.05);
      g.add(spareMotor);
    }

    // --- 6. Central Corridor & Lab Compound Workers Carrying Core Crates & 0.074 mm Pouches ---
    const overallMat = new THREE.MeshStandardMaterial({ color: '#2f75c4', roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#eee9df', roughness: 0.78 });
    const hardhatMat = new THREE.MeshStandardMaterial({ color: '#ffd026', roughness: 0.4 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c29b', roughness: 0.68 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#3e3128', roughness: 0.85 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: '#38b2ac', roughness: 0.45 });

    const createCorridorWorker = (cargo: 'crate' | 'pouch') => {
      const root = new THREE.Group();
      root.scale.setScalar(0.5);

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.24, 6, 10), overallMat);
      torso.position.y = 0.56;
      torso.castShadow = true;
      root.add(torso);

      const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), shirtMat);
      shoulders.position.y = 0.67;
      root.add(shoulders);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), skinMat);
      head.position.y = 0.9;
      head.castShadow = true;
      root.add(head);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hardhatMat
      );
      dome.position.y = 0.94;
      root.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.032, 12), hardhatMat);
      brim.position.set(0, 0.935, 0.025);
      root.add(brim);

      const legGeo = new THREE.CapsuleGeometry(0.068, 0.18, 4, 8);
      const leftLeg = new THREE.Mesh(legGeo, overallMat);
      leftLeg.position.set(-0.085, 0.24, 0);
      const rightLeg = new THREE.Mesh(legGeo, overallMat);
      rightLeg.position.set(0.085, 0.24, 0);
      root.add(leftLeg, rightLeg);

      const bootGeo = new THREE.BoxGeometry(0.11, 0.08, 0.17);
      const lBoot = new THREE.Mesh(bootGeo, bootMat);
      lBoot.position.set(0, -0.14, 0.03);
      leftLeg.add(lBoot);
      const rBoot = new THREE.Mesh(bootGeo, bootMat);
      rBoot.position.set(0, -0.14, 0.03);
      rightLeg.add(rBoot);

      const armGeo = new THREE.CapsuleGeometry(0.052, 0.2, 4, 8);
      const leftArm = new THREE.Mesh(armGeo, shirtMat);
      leftArm.position.set(-0.22, 0.62, 0.08);
      leftArm.rotation.x = -0.95;
      const rightArm = new THREE.Mesh(armGeo, shirtMat);
      rightArm.position.set(0.22, 0.62, 0.08);
      rightArm.rotation.x = -0.95;
      root.add(leftArm, rightArm);

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.26),
        cargo === 'crate' ? oakMat : pouchMat
      );
      box.position.set(0, 0.58, 0.26);
      box.castShadow = true;
      root.add(box);

      scene.add(root);
      return { root, leftLeg, rightLeg, leftArm, rightArm };
    };

    const corridorWorkers: CorridorWorker[] = [];
    const registerCorridorWorker = (
      cargo: 'crate' | 'pouch',
      pts: [number, number][],
      speed: number,
      startSeg = 0,
      requiredBay?: ExpandableBayId
    ) => {
      const actor = createCorridorWorker(cargo);
      const waypoints = pts.map(([x, z]) => new THREE.Vector3(x, 0.07, z));
      actor.root.position.copy(waypoints[0]);
      corridorWorkers.push({
        group: actor.root,
        leftLeg: actor.leftLeg,
        rightLeg: actor.rightLeg,
        leftArm: actor.leftArm,
        rightArm: actor.rightArm,
        waypoints,
        segIdx: startSeg % waypoints.length,
        segT: 0.2,
        speed,
        bobOffset: corridorWorkers.length * 1.4,
        requiredBay,
      });
    };

    // Ombor Hub North Door <-> Central Corridor <-> Kesish Doorway
    registerCorridorWorker(
      'crate',
      [
        [-0.45, 1.15],
        [-0.45, -0.25],
        [-4.2, -0.25],
        [-4.2, -1.5],
        [-4.2, -0.25],
        [-0.45, -0.25],
      ],
      1.35,
      0
    );

    // Ombor Hub North Door <-> Central Corridor <-> Maydalash Doorway
    registerCorridorWorker(
      'crate',
      [
        [0.45, 1.15],
        [0.45, -0.55],
        [4.2, -0.55],
        [4.2, -1.5],
        [4.2, -0.55],
        [0.45, -0.55],
      ],
      1.32,
      2
    );

    // Ombor Hub <-> Central Corridor <-> Geologlar xonasi (QA/QC core samples)
    registerCorridorWorker(
      'pouch',
      [
        [-0.55, 1.15],
        [-0.55, 0.25],
        [-6.4, 0.25],
        [-6.4, 1.25],
        [-6.4, 0.25],
        [-0.55, 0.25],
      ],
      1.22,
      1
    );

    // Lab Compound Courtyard Runner carrying unloaded 0.074 mm pouches into Eritish xonasi
    registerCorridorWorker(
      'pouch',
      [
        [0.0, 11.65],
        [-3.2, 11.65],
        [-3.2, 12.45],
        [-3.2, 11.65],
      ],
      1.25,
      0
    );

    // Eritish xonasi <-> Tahlil xonasi interior pass-through runner
    registerCorridorWorker(
      'pouch',
      [
        [-1.15, 15.1],
        [1.15, 15.1],
      ],
      1.12,
      0
    );

    // --- 7. Front Asphalt Street Haul Trucks (YUK QABUL) & Yellow 0.074 mm Lab Pouch Shuttle Trucks (Darvoza) ---
    const truckCabMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.44 });
    const truckGlassMat = new THREE.MeshStandardMaterial({ color: '#84c5ec', roughness: 0.25 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.9 });
    const pouchPaperMat = new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.72 });
    const pouchTealMat = new THREE.MeshStandardMaterial({ color: '#2c7a7b', roughness: 0.5 });

    const createDeliveryTruck = (dir: 1 | -1, z: number, startX: number): DeliveryTruck => {
      const g = new THREE.Group();
      g.scale.setScalar(0.72);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.86), darkSteelMat);
      chassis.position.y = 0.25;
      chassis.castShadow = true;
      g.add(chassis);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.38, 0.84), truckCabMat);
      bed.position.set(-0.32, 0.5, 0);
      bed.castShadow = true;
      g.add(bed);

      const cargoCrate = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.26, 0.62),
        new THREE.MeshStandardMaterial({ color: '#cfa065', roughness: 0.75 })
      );
      cargoCrate.position.set(-0.32, 0.76, 0);
      cargoCrate.castShadow = true;
      g.add(cargoCrate);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.56, 0.82), truckCabMat);
      cab.position.set(0.58, 0.58, 0);
      cab.castShadow = true;
      g.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.68), truckGlassMat);
      windshield.position.set(0.86, 0.66, 0);
      g.add(windshield);

      const wheels: THREE.Mesh[] = [];
      const wheelGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 12);
      for (const [wx, wz] of [
        [-0.54, 0.44],
        [-0.54, -0.44],
        [0.54, 0.44],
        [0.54, -0.44],
      ] as [number, number][]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.19, wz);
        g.add(w);
        wheels.push(w);
      }

      if (dir === -1) g.rotation.y = Math.PI;
      g.position.set(startX, 0.04, z);
      scene.add(g);

      return {
        group: g,
        wheels,
        cargoCrate,
        x: startX,
        dir,
        z,
        speed: 2.35 + Math.random() * 0.35,
        dockPause: 0,
        unloadedThisTrip: false,
      };
    };

    const roadTrucks: DeliveryTruck[] = [];
    for (let i = 0; i < MAX_VISIBLE_TRUCKS; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneZ = dir === 1 ? 8.35 : 9.6;
      const startX = -11.5 + i * 4.4;
      roadTrucks.push(createDeliveryTruck(dir, laneZ, startX));
    }

    // Yellow 0.074 mm Sample Pouch Shuttle Trucks driving from Ombor across the road THROUGH Darvoza gate!
    interface LabShuttleTruck {
      group: THREE.Group;
      wheels: THREE.Mesh[];
      pouchStack: THREE.Group;
      phase: 'toGate' | 'enterGate' | 'unloadPause' | 'exitGate' | 'returnDock' | 'loadPause';
      t: number;
      speed: number;
    }

    const createLabPouchTruck = (startPhase: LabShuttleTruck['phase'], startT: number): LabShuttleTruck => {
      const g = new THREE.Group();
      g.scale.setScalar(0.68);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 1.8), darkSteelMat);
      chassis.position.y = 0.25;
      chassis.castShadow = true;
      g.add(chassis);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 1.1), truckCabMat);
      bed.position.set(0, 0.48, -0.32);
      bed.castShadow = true;
      g.add(bed);

      // Stacked 0.074 mm sample pouches visibly riding in the yellow truck bed!
      const pouchStack = new THREE.Group();
      for (let py = 0; py < 2; py++) {
        for (let pz = -1; pz <= 1; pz++) {
          const p = createSealedPouchMesh(pouchPaperMat, pouchTealMat, truckCabMat);
          p.position.set(0, 0.66 + py * 0.13, -0.32 + pz * 0.3);
          pouchStack.add(p);
        }
      }
      g.add(pouchStack);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.56, 0.58), truckCabMat);
      cab.position.set(0, 0.58, 0.56);
      cab.castShadow = true;
      g.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.25, 0.08), truckGlassMat);
      windshield.position.set(0, 0.66, 0.84);
      g.add(windshield);

      const wheels: THREE.Mesh[] = [];
      const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12);
      for (const [wx, wz] of [
        [0.44, -0.52],
        [-0.44, -0.52],
        [0.44, 0.52],
        [-0.44, 0.52],
      ] as [number, number][]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.18, wz);
        g.add(w);
        wheels.push(w);
      }

      g.position.set(0, 0.04, 8.2);
      scene.add(g);

      return {
        group: g,
        wheels,
        pouchStack,
        phase: startPhase,
        t: startT,
        speed: 0.72,
      };
    };

    const labShuttleTrucks: LabShuttleTruck[] = [
      createLabPouchTruck('enterGate', 0.15),
      createLabPouchTruck('returnDock', 0.3),
    ];

    // --- 8. Tap / Raycast Room Selection ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    const handlePointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
      downTime = performance.now();
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      const dtMs = performance.now() - downTime;
      if (dist > 9 || dtMs > 450) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const meshes = roomHitboxes.map((h) => h.mesh);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const match = roomHitboxes.find((h) => h.mesh === hitObj);
        if (match) {
          propsRef.current.onSelectRoom(match.roomId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // --- 9. Screen Projection Helper for Floating +$ Popups ---
    const projVec = new THREE.Vector3();
    const projectToScreen = (worldPos: THREE.Vector3) => {
      projVec.copy(worldPos).project(camera);
      return {
        x: Math.round((projVec.x * 0.5 + 0.5) * container.clientWidth),
        y: Math.round((-projVec.y * 0.5 + 0.5) * container.clientHeight),
      };
    };

    const dockPopupWorld = new THREE.Vector3(0.0, 1.35, 6.9);

    // --- 10. Main 60fps Animation & High-Detail Room Simulation Loop ---
    let kesishTimer = 1.65;
    let maydalashTimer = 1.95;
    let labTimer = 2.2;
    let fallbackDeliveryTimer = 2.4;
    let lastAuditNonce = propsRef.current.arbitrationPulseNonce ?? 0;

    let lastTime = performance.now();
    let elapsed = 0;
    // --- Phase 8B Juice: day/night rig, sparkle bursts, elastic bounce, micro-icons ---
    const dayNight = createDayNightRig(scene, sunLight, ambientLight, hemiLight, 1);
    const bursts = createBurstSystem(scene);
    const microIcons = createMicroIconSystem(scene);
    const bounces: BounceEntry[] = [];
    const roomLevelSnapshot = (st: GameState): Record<string, number> => ({
      kesish_1: st.upgrades.saw + st.upgrades.oven + st.upgrades.workers + st.sawSlots,
      maydalash_1:
        st.upgrades.crusher + st.upgrades.pulverizer + st.upgrades.maydalashWorkers +
        st.crusherSlots + st.pulverizerSlots,
      ombor_1: st.upgrades.omborWorkers + st.shelfLevel + st.rackSlots,
      geologlar_xonasi: st.geologistCount + st.geologistLevel + st.qaqcLevel,
      lab_eritish: st.furnaceLevel + st.furnaceSlots + st.upgrades.furnaceWorkers,
      lab_tahlil: st.analyzerLevel + st.analyzerSlots + st.upgrades.labWorkers,
    });
    let prevLevels: Record<string, number> | null = null;
    const prevUnlocked: Record<string, boolean> = {};
    let microTimer = 3.0;
    let prevBreakdownStage: StageId | null = null;
    const juiceBounce = (roomId: string) => {
      const g = roomMachineGroups[roomId];
      const def = INDOOR_ROOMS.find((r) => r.id === roomId);
      if (!g || !def) return;
      const existing = bounces.find((b) => b.group === g);
      if (existing) existing.t = 0;
      else bounces.push({ group: g, baseScale: g.scale.x, t: 0 });
      bursts.burst(new THREE.Vector3(def.popupWorld.x, def.popupWorld.y + 0.4, def.popupWorld.z), 18);
    };

    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (propsRef.current.paused) {
        renderer.render(scene, camera);
        return;
      }
      elapsed += dt;

      const currState = propsRef.current.state;
      const boostActive = currState.boostRemaining > 0;
      const boostMult = boostActive ? 2.0 : 1.0;

      // --- Phase 8B juice per-frame ---
      dayNight.update(dt, currState.shiftElapsed / SHIFT_DURATION_SECONDS);
      {
        const levels = roomLevelSnapshot(currState);
        if (prevLevels) {
          for (const id of Object.keys(levels)) {
            if (levels[id] > (prevLevels[id] ?? levels[id])) {
              juiceBounce(id);
            }
          }
        }
        prevLevels = levels;
        for (const def of INDOOR_ROOMS) {
          const u = isComplexRoomUnlocked(currState, def.id);
          if (def.id in prevUnlocked && u && !prevUnlocked[def.id]) {
            juiceBounce(def.id);
          }
          prevUnlocked[def.id] = u;
        }
        for (let i = bounces.length - 1; i >= 0; i--) {
          const b = bounces[i];
          b.t += dt;
          const k = elasticScale(b.t);
          b.group.scale.setScalar(b.baseScale * k);
          if (b.t >= 1.1) {
            b.group.scale.setScalar(b.baseScale);
            bounces.splice(i, 1);
          }
        }
        bursts.update(dt);

        // Tiny micro-icon bubbles: 🔧 ONLY during a real breakdown, ✓ when it is fixed
        const bStage = propsRef.current.breakdownStage ?? null;
        const stageRooms: Record<string, string[]> = {
          kesish: ['kesish_1'],
          maydalash: ['maydalash_1'],
          ombor: ['ombor_1'],
          lab: ['lab_eritish', 'lab_tahlil'],
        };
        const roomPos = (id: string) => {
          const r = INDOOR_ROOMS.find((x) => x.id === id);
          return r
            ? new THREE.Vector3(r.popupWorld.x, r.popupWorld.y + 0.9, r.popupWorld.z)
            : null;
        };
        if (bStage !== prevBreakdownStage) {
          if (!bStage && prevBreakdownStage) {
            const ids = stageRooms[prevBreakdownStage] ?? [];
            ids.forEach((id) => {
              const p = roomPos(id);
              if (p) microIcons.spawn('✓', p);
            });
          }
          prevBreakdownStage = bStage;
          microTimer = 0;
        }
        microTimer -= dt;
        if (microTimer <= 0) {
          microTimer = 3.2;
          if (bStage) {
            (stageRooms[bStage] ?? []).forEach((id) => {
              const p = roomPos(id);
              if (p) microIcons.spawn('🔧', p);
            });
          } else if (boostActive && Math.random() < 0.5) {
            const open = INDOOR_ROOMS.filter((r) => isComplexRoomUnlocked(currState, r.id));
            const room = open[Math.floor(Math.random() * open.length)];
            const p = room ? roomPos(room.id) : null;
            if (p) microIcons.spawn('⚡', p);
          }
        }
        microIcons.update(dt);
      }

      const currAuditNonce = propsRef.current.arbitrationPulseNonce ?? 0;
      if (currAuditNonce !== lastAuditNonce) {
        lastAuditNonce = currAuditNonce;
        ombor1Assembly.triggerAuditFlash();
      }

      // 1. Sync Room Unlock States, Floor Plaques, Locked Floor Decals & Selection Border
      INDOOR_ROOMS.forEach((def) => {
        const unlocked = isComplexRoomUnlocked(currState, def.id);
        const fMesh = roomFloorMeshes[def.id];
        if (fMesh) {
          const targetMat = unlocked ? roomUnlockedFloorMats[def.id] : lockedFloorMat;
          if (fMesh.material !== targetMat) fMesh.material = targetMat;
        }
        const plaque = roomUnlockedPlaques[def.id];
        if (plaque) plaque.visible = unlocked;

        const mGroup = roomMachineGroups[def.id];
        if (mGroup) mGroup.visible = unlocked;

        const selFrame = roomSelectionFrames[def.id];
        if (selFrame) selFrame.visible = propsRef.current.selectedRoomId === def.id;

        const lockObj = roomLockedGroups[def.id];
        if (lockObj) {
          lockObj.group.visible = !unlocked;
          if (!unlocked) {
            const info = LOCKED_BAY_CATALOG[def.id];
            const bayTarget = getBayUnlockTargetId(def.id);
            const canUnlock = bayTarget
              ? evaluateUnlockConditions(currState, bayTarget).allMet
              : info
                ? currState.cash >= info.cost
                : false;
            if (canUnlock !== lockObj.lastAffordable) {
              lockObj.lastAffordable = canUnlock;
              const nextTex = createLockedPriceFloorTexture(
                disposableTextures,
                lockObj.costText,
                canUnlock
              );
              lockObj.decalMat.map = nextTex;
              lockObj.decalMat.needsUpdate = true;
              lockObj.padlockBodyMat.color.set(canUnlock ? '#6ee7b7' : '#e2e8f0');
            }
          }
        }
      });

      // 2. Smooth Isometric Camera Zoom Onto Selected Room (Full Standalone Close-Up Detail!)
      const selId = propsRef.current.selectedRoomId;
      const drawerUp = propsRef.current.inspectorOpen;
      const focusKey = `${selId ?? 'overview'}:${drawerUp ? 'open' : 'closed'}`;
      if (focusKey !== lastFocusedKey) {
        lastFocusedKey = focusKey;
        if (selId) {
          const def = INDOOR_ROOMS.find((r) => r.id === selId);
          if (def) {
            // Offset target slightly along camera ray direction so room sits centered in upper half above drawer!
            const xShift = drawerUp ? 0.65 : 0.15;
            const zShift = drawerUp ? 1.55 : 0.35;
            desiredTarget.set(def.cx + xShift, 0.3, def.cz + zShift);
            const zoomFactor = drawerUp ? 0.33 : 0.5;
            desiredOffset.copy(overviewOffset).multiplyScalar(zoomFactor);
            cameraEasing = true;
          }
        } else {
          desiredTarget.copy(overviewTarget);
          desiredOffset.copy(overviewOffset);
          cameraEasing = true;
        }
      }

      if (cameraEasing) {
        const desiredCamPos = desiredTarget.clone().add(desiredOffset);
        controls.target.lerp(desiredTarget, Math.min(1, dt * 6.0));
        camera.position.lerp(desiredCamPos, Math.min(1, dt * 6.0));
        if (
          controls.target.distanceTo(desiredTarget) < 0.03 &&
          camera.position.distanceTo(desiredCamPos) < 0.05
        ) {
          cameraEasing = false;
        }
      }

      // 3. Tick All High-Detail 3D Room Builders!
      kesish1Assembly.update(dt, now, {
        sawLevel: currState.upgrades.saw,
        sawSlots: currState.sawSlots,
        ovenLevel: currState.upgrades.oven,
        workerCount: currState.upgrades.workers,
        halfCoresStored: currState.halfCoresStored,
        boostActive,
      });

      ombor1Assembly.update(dt, now, {
        archiveCount: currState.halfCoresStored,
        duplicateCount: currState.duplicateCount,
        shelfLevel: currState.shelfLevel,
        rackSlots: currState.rackSlots,
        workerCount: currState.upgrades.omborWorkers,
        arbitrationPending: currState.arbitrationPending,
        boostActive,
      });

      maydalash1Assembly.update(dt, now, {
        crusherLevel: currState.upgrades.crusher,
        crusherSlots: currState.crusherSlots,
        pulverizerLevel: currState.upgrades.pulverizer,
        pulverizerSlots: currState.pulverizerSlots,
        workerCount: currState.upgrades.maydalashWorkers,
        driedQueue: currState.driedQueue,
        duplicateCount: currState.duplicateCount,
        boostActive,
      });

      geologlarAssembly.update(dt, now, {
        geologistCount: currState.geologistCount,
        geologistLevel: currState.geologistLevel,
        qaqcLevel: currState.qaqcLevel,
        boostActive,
      });

      eritishAssembly.update(dt, now, {
        furnaceLevel: currState.furnaceLevel,
        furnaceSlots: currState.furnaceSlots,
        workerCount: currState.upgrades.furnaceWorkers,
        labQueue: currState.labQueue,
        boostActive,
      });

      tahlilAssembly.update(dt, now, {
        qaqcLevel: currState.qaqcLevel,
        analyzerLevel: currState.analyzerLevel,
        analyzerSlots: currState.analyzerSlots,
        workerCount: currState.upgrades.labWorkers,
        boostActive,
      });

      // 4. Animate Central Corridor & Lab Compound Workers
      corridorWorkers.forEach((w) => {
        const active = !w.requiredBay || currState.unlockedBays.includes(w.requiredBay);
        w.group.visible = active;
        if (!active) return;

        const pA = w.waypoints[w.segIdx];
        const nextIdx = (w.segIdx + 1) % w.waypoints.length;
        const pB = w.waypoints[nextIdx];
        const dist = Math.max(0.05, pA.distanceTo(pB));
        w.segT += (dt * w.speed * boostMult) / dist;
        if (w.segT >= 1) {
          w.segT -= 1;
          w.segIdx = nextIdx;
        }

        const currA = w.waypoints[w.segIdx];
        const currB = w.waypoints[(w.segIdx + 1) % w.waypoints.length];
        w.group.position.lerpVectors(currA, currB, Math.min(1, w.segT));
        w.group.rotation.y = Math.atan2(currB.x - currA.x, currB.z - currA.z);

        const stride = elapsed * 11 * boostMult + w.bobOffset;
        w.leftLeg.rotation.x = Math.sin(stride) * 0.48;
        w.rightLeg.rotation.x = -Math.sin(stride) * 0.48;
        w.group.position.y = 0.07 + Math.abs(Math.sin(stride)) * 0.024;
      });

      // 5. Animate Front Street Haul Trucks Arriving at YUK QABUL Dock & Returning to Konlar
      const omborFull = isOmborFull(currState);
      const truckThrottle = omborFull ? 0.28 : 1.0;
      const activeTruckCount = Math.min(MAX_VISIBLE_TRUCKS, Math.max(1, currState.truckCount));
      roadTrucks.forEach((tr, idx) => {
        const visible = idx < activeTruckCount;
        tr.group.visible = visible;
        if (!visible) return;

        if (tr.dockPause > 0) {
          tr.dockPause -= dt * boostMult * truckThrottle;
          return;
        }

        if (tr.dir === 1 && !tr.unloadedThisTrip && Math.abs(tr.x - 0.0) < 0.18) {
          if (omborFull) {
            // Queue visibly at dock when Ombor is full instead of unloading free cash
            tr.dockPause = 0.7;
            const pt = projectToScreen(dockPopupWorld);
            propsRef.current.onKonProduced(pt.x, pt.y);
            return;
          }
          tr.unloadedThisTrip = true;
          tr.dockPause = 0.9;
          tr.cargoCrate.visible = false;
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onKonProduced(pt.x, pt.y);
          propsRef.current.onTruckDelivery();
          fallbackDeliveryTimer = 2.8;
          return;
        }

        tr.x += tr.dir * tr.speed * boostMult * truckThrottle * dt;
        if (tr.dir === 1 && tr.x > 12.8) {
          tr.x = -12.8;
          tr.unloadedThisTrip = false;
          tr.cargoCrate.visible = true;
        } else if (tr.dir === -1 && tr.x < -12.8) {
          tr.x = 12.8;
          tr.cargoCrate.visible = false;
        }

        tr.group.position.x = tr.x;
        tr.wheels.forEach((wh) => {
          wh.rotation.z -= dt * 8 * boostMult * truckThrottle;
        });
      });

      // 5B. Animate Yellow 0.074 mm Sample Pouch Shuttle Trucks Driving Ombor -> Road -> Darvoza -> Lab Yard!
      const activeLabShuttles = currState.truckCount >= 2 || currState.furnaceSlots >= 2 ? 2 : 1;
      const dockPt = new THREE.Vector3(-1.45, 0.04, 7.88);
      const gateApproachPt = new THREE.Vector3(0.0, 0.04, 9.45);
      const labPadPt = new THREE.Vector3(0.0, 0.04, 11.46);
      const exitLanePt = new THREE.Vector3(1.45, 0.04, 7.88);

      labShuttleTrucks.forEach((st, idx) => {
        st.group.visible = idx < activeLabShuttles;
        if (!st.group.visible) return;
        const step = dt * st.speed * boostMult;
        let moving = true;

        if (st.phase === 'toGate') {
          st.pouchStack.visible = true;
          st.t += step * 0.9;
          st.group.position.lerpVectors(dockPt, gateApproachPt, Math.min(1, st.t));
          st.group.rotation.y = Math.atan2(gateApproachPt.x - dockPt.x, gateApproachPt.z - dockPt.z);
          if (st.t >= 1) {
            st.phase = 'enterGate';
            st.t = 0;
          }
        } else if (st.phase === 'enterGate') {
          st.pouchStack.visible = true;
          st.t += step * 0.85;
          st.group.position.lerpVectors(gateApproachPt, labPadPt, Math.min(1, st.t));
          st.group.rotation.y = 0;
          if (st.t >= 1) {
            st.phase = 'unloadPause';
            st.t = 0;
          }
        } else if (st.phase === 'unloadPause') {
          moving = false;
          st.t += step * 1.1;
          if (st.t >= 0.45) st.pouchStack.visible = false;
          if (st.t >= 1) {
            st.phase = 'exitGate';
            st.t = 0;
          }
        } else if (st.phase === 'exitGate') {
          st.pouchStack.visible = false;
          st.t += step * 0.85;
          st.group.position.lerpVectors(labPadPt, gateApproachPt, Math.min(1, st.t));
          st.group.rotation.y = Math.PI;
          if (st.t >= 1) {
            st.phase = 'returnDock';
            st.t = 0;
          }
        } else if (st.phase === 'returnDock') {
          st.pouchStack.visible = false;
          st.t += step * 0.8;
          const targetPt = idx === 0 ? dockPt : exitLanePt;
          st.group.position.lerpVectors(gateApproachPt, targetPt, Math.min(1, st.t));
          st.group.rotation.y = Math.atan2(targetPt.x - gateApproachPt.x, targetPt.z - gateApproachPt.z);
          if (st.t >= 1) {
            st.phase = 'loadPause';
            st.t = 0;
          }
        } else {
          moving = false;
          st.t += step * 1.2;
          if (st.t >= 0.5) st.pouchStack.visible = true;
          if (st.t >= 1) {
            st.phase = 'toGate';
            st.t = 0;
          }
        }

        if (moving) {
          st.wheels.forEach((wh) => {
            wh.rotation.x += dt * 7.5 * boostMult;
          });
        }
      });

      const konRate =
        (0.2 + (currState.rigCount - 1) * 0.06) *
        (1 + (currState.unlockedMines.length - 1) * 0.2) *
        boostMult *
        truckThrottle;
      fallbackDeliveryTimer -= dt * konRate;
      if (fallbackDeliveryTimer <= 0) {
        fallbackDeliveryTimer = 2.8;
        if (!omborFull) {
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onKonProduced(pt.x, pt.y);
        }
      }

      // 6. Indoor Pipeline Production Timers (Gentler level scaling so slots & bottlenecks matter!)
      const kesishMult = 1.0 + Math.max(0, currState.sawSlots - 1) * 0.36;
      const kesishSpeed =
        (0.24 + (currState.upgrades.saw - 1) * 0.032 + (currState.upgrades.oven - 1) * 0.032) *
        kesishMult *
        boostMult;
      kesishTimer -= dt * kesishSpeed;
      if (kesishTimer <= 0) {
        kesishTimer = 2.0;
        const pick = INDOOR_ROOMS.find((r) => r.id === 'kesish_1') ?? INDOOR_ROOMS[0];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onKesishProduced(pt.x, pt.y);
      }

      const mayMult =
        1.0 +
        Math.max(0, currState.crusherSlots - 1) * 0.28 +
        Math.max(0, currState.pulverizerSlots - 1) * 0.28;
      const maySpeed =
        (0.22 + (currState.upgrades.crusher - 1) * 0.032 + (currState.upgrades.pulverizer - 1) * 0.035) *
        mayMult *
        boostMult;
      maydalashTimer -= dt * maySpeed;
      if (maydalashTimer <= 0) {
        maydalashTimer = 2.1;
        const pick = INDOOR_ROOMS.find((r) => r.id === 'maydalash_1') ?? INDOOR_ROOMS[2];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onMaydalashProduced(pt.x, pt.y);
      }

      const labMult =
        1.0 +
        Math.max(0, currState.furnaceSlots - 1) * 0.32 +
        Math.max(0, currState.analyzerSlots - 1) * 0.36;
      const labSpeed =
        (0.2 +
          (currState.furnaceLevel - 1) * 0.028 +
          (currState.qaqcLevel - 1) * 0.025 +
          (currState.analyzerLevel - 1) * 0.036) *
        labMult *
        boostMult;
      labTimer -= dt * labSpeed;
      if (labTimer <= 0) {
        labTimer = 2.25;
        const targetLabId: ComplexRoomId = Math.random() < 0.35 ? 'lab_eritish' : 'lab_tahlil';
        const pick = INDOOR_ROOMS.find((r) => r.id === targetLabId) ?? INDOOR_ROOMS[6];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onLabProduced(pt.x, pt.y);
      }

      // 7. Tight Rectangular Pan Clamping (Covers Main Building + Separate Walled Lab Compound)
      controls.update();
      const clampedX = Math.max(-7.8, Math.min(7.8, controls.target.x));
      const clampedY = Math.max(0.0, Math.min(0.6, controls.target.y));
      const clampedZ = Math.max(-5.2, Math.min(15.6, controls.target.z));
      if (
        clampedX !== controls.target.x ||
        clampedY !== controls.target.y ||
        clampedZ !== controls.target.z
      ) {
        const dx = clampedX - controls.target.x;
        const dy = clampedY - controls.target.y;
        const dz = clampedZ - controls.target.z;
        controls.target.set(clampedX, clampedY, clampedZ);
        camera.position.x += dx;
        camera.position.y += dy;
        camera.position.z += dz;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);
    const handleResize = () => updateOverviewFraming();
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelAutoEase);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      bursts.dispose();
      microIcons.dispose();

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
    <div
      ref={containerRef}
      id="complex-canvas-root"
      className="relative h-full w-full overflow-hidden touch-none"
    />
  );
}
