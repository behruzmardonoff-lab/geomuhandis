import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isComplexRoomUnlocked, LOCKED_BAY_CATALOG } from '../game/bays';
import { formatMoney, MAX_VISIBLE_TRUCKS } from '../game/state';
import type { ComplexRoomId, ExpandableBayId, GameState } from '../game/types';
import { buildKesishInterior } from './builders/kesishBuilder';
import { buildLabInterior } from './builders/labBuilder';
import { buildMaydalashInterior } from './builders/maydalashBuilder';
import { buildOmborInterior } from './builders/omborBuilder';
import {
  createCrushedGravelTrayMesh,
  createDashedZoneGroup,
  createHalfCoreMesh,
} from './builders/shared';

export interface ComplexSceneProps {
  state: GameState;
  selectedRoomId: ComplexRoomId | null;
  inspectorOpen: boolean;
  arbitrationPulseNonce?: number;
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
 * Symmetrical Rectangular Building Footprint: 16.8 × 12.6 units
 * X ∈ [-8.4, +8.4], Z ∈ [-6.3, +6.3]
 * - North Row (Z ∈ [-6.3, -1.5], 3 spacious rooms × 5.6 × 4.8):
 *     1. Kesish #1 ([-8.4, -2.8])
 *     2. Omborxona ([-2.8, +2.8])
 *     3. Maydalash #1 ([+2.8, +8.4])
 * - Central Corridor Band (Z ∈ [-1.5, +1.7], depth 3.2):
 *     Left Bay [-8.4, -6.0]: Ta’mir ustaxonasi (2.4 × 3.2)
 *     Wide Central Corridor [-6.0, +6.0]: #4a5560 (12.0 × 3.2) + Qabulxona Hall [-0.6, +0.6] × [+1.7, +6.3]
 *     Right Bay [+6.0, +8.4]: Ombor kengaytma (2.4 × 3.2)
 * - South Row (Z ∈ [+1.7, +6.3], 4 symmetrical rooms × 3.9 × 4.6):
 *     Kesish #2 ([-8.4, -4.5]), Laboratoriya #1 ([-4.5, -0.6]),
 *     Maydalash #2 ([+0.6, +4.5]), Lab #2 ([+4.5, +8.4])
 */
const INDOOR_ROOMS: IndoorRoomDef[] = [
  {
    id: 'kesish_1',
    plaqueNumber: '1',
    cx: -5.6,
    cz: -3.9,
    w: 5.6,
    d: 4.8,
    unlockedFloorHex: '#b8b2a6',
    plaquePos: [-7.85, -5.75],
    popupWorld: new THREE.Vector3(-5.6, 1.35, -3.9),
  },
  {
    id: 'ombor_1',
    plaqueNumber: '2',
    cx: 0.0,
    cz: -3.9,
    w: 5.6,
    d: 4.8,
    unlockedFloorHex: '#bfa98a',
    plaquePos: [-2.25, -2.05],
    popupWorld: new THREE.Vector3(0.0, 1.35, -3.9),
  },
  {
    id: 'maydalash_1',
    plaqueNumber: '3',
    cx: 5.6,
    cz: -3.9,
    w: 5.6,
    d: 4.8,
    unlockedFloorHex: '#aeb6bf',
    plaquePos: [3.35, -2.05],
    popupWorld: new THREE.Vector3(5.6, 1.35, -3.9),
  },
  {
    id: 'kesish_2',
    plaqueNumber: '5',
    cx: -6.45,
    cz: 4.0,
    w: 3.9,
    d: 4.6,
    unlockedFloorHex: '#b8b2a6',
    plaquePos: [-7.85, 2.25],
    popupWorld: new THREE.Vector3(-6.45, 1.3, 4.0),
    bayId: 'kesish_2',
  },
  {
    id: 'lab_1',
    plaqueNumber: '4',
    cx: -2.55,
    cz: 4.0,
    w: 3.9,
    d: 4.6,
    unlockedFloorHex: '#d8e3e8',
    plaquePos: [-3.95, 2.25],
    popupWorld: new THREE.Vector3(-2.55, 1.35, 4.0),
  },
  {
    id: 'maydalash_2',
    plaqueNumber: '6',
    cx: 2.55,
    cz: 4.0,
    w: 3.9,
    d: 4.6,
    unlockedFloorHex: '#aeb6bf',
    plaquePos: [1.15, 2.25],
    popupWorld: new THREE.Vector3(2.55, 1.3, 4.0),
    bayId: 'maydalash_2',
  },
  {
    id: 'lab_2',
    plaqueNumber: '7',
    cx: 6.45,
    cz: 4.0,
    w: 3.9,
    d: 4.6,
    unlockedFloorHex: '#d8e3e8',
    plaquePos: [5.05, 2.25],
    popupWorld: new THREE.Vector3(6.45, 1.3, 4.0),
    bayId: 'lab_2',
  },
  {
    id: 'tamir_ustaxonasi',
    plaqueNumber: '8',
    cx: -7.2,
    cz: 0.1,
    w: 2.4,
    d: 3.2,
    unlockedFloorHex: '#b6bec6',
    plaquePos: [-7.85, -1.05],
    popupWorld: new THREE.Vector3(-7.2, 1.25, 0.1),
    bayId: 'tamir_ustaxonasi',
  },
  {
    id: 'ombor_ext',
    plaqueNumber: '9',
    cx: 7.2,
    cz: 0.1,
    w: 2.4,
    d: 3.2,
    unlockedFloorHex: '#bfa98a',
    plaquePos: [6.55, -1.05],
    popupWorld: new THREE.Vector3(7.2, 1.25, 0.1),
    bayId: 'ombor_ext',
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

function createYukQabulSignTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#5a3d2b';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.fillStyle = '#2d241c';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YUK QABUL', w / 2, h / 2 + 3);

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
      200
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
    controls.maxDistance = 64;
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    const overviewTarget = new THREE.Vector3(0.0, 0.2, 0.75);
    // ~26.6° yaw: atan2(18.0, 36.0) ≈ 26.57° for rich 3D depth on every machine & rack!
    const overviewOffset = new THREE.Vector3(18.0, 37.5, 36.0);

    const updateOverviewFraming = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 44;
        overviewOffset.set(17.8, 37.8, 35.8);
        controls.maxDistance = 64;
      } else if (aspect < 1.1) {
        camera.fov = 38;
        overviewOffset.set(13.2, 27.0, 26.4);
        controls.maxDistance = 50;
      } else {
        camera.fov = 34;
        overviewOffset.set(11.4, 23.0, 22.8);
        controls.maxDistance = 46;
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
    sunLight.position.set(15, 26, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 70;
    const sc = 14.5;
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
    yardTex.repeat.set(7, 6);

    const yardSlab = new THREE.Mesh(
      new THREE.BoxGeometry(24.0, 0.3, 21.2),
      new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.9 })
    );
    yardSlab.position.set(0, -0.15, 1.4);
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
    const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.09, 0.16), curbMat);
    frontCurb.position.set(0, 0.045, 7.68);
    frontCurb.receiveShadow = true;
    scene.add(frontCurb);

    // Asphalt street in front (Z ∈ [+7.68, +10.28]) + painted lane dashes
    const asphaltRoad = new THREE.Mesh(
      new THREE.BoxGeometry(24.0, 0.04, 2.6),
      new THREE.MeshStandardMaterial({ color: '#353b43', roughness: 0.92 })
    );
    asphaltRoad.position.set(0, 0.02, 8.98);
    asphaltRoad.receiveShadow = true;
    scene.add(asphaltRoad);

    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.09, 0.22), curbMat);
    southCurb.position.set(0, 0.045, 10.35);
    scene.add(southCurb);

    const dashMat = new THREE.MeshStandardMaterial({ color: '#f1c644', roughness: 0.65 });
    const dashGeo = new THREE.BoxGeometry(0.95, 0.015, 0.11);
    for (let dx = -10.5; dx <= 10.5; dx += 2.1) {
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
    const signTex = createYukQabulSignTexture(disposableTextures);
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

    // Stylized Faceted Low-Poly Green Trees along front lawn & side yard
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

    // --- 2. Wide Central Walkway Corridor (#4a5560, width 3.2 units) + Qabulxona Hall ---
    const corridorTex = createTiledFloorTexture(disposableTextures, '#455462', '#3b4854', 6);
    corridorTex.repeat.set(8, 2);
    const corridorMat = new THREE.MeshStandardMaterial({ map: corridorTex, roughness: 0.84 });

    const mainCorridor = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.05, 3.2), corridorMat);
    mainCorridor.position.set(0, 0.045, 0.1);
    mainCorridor.receiveShadow = true;
    scene.add(mainCorridor);

    const runnerMat = new THREE.MeshStandardMaterial({ color: '#526373', roughness: 0.82 });
    const mainRunner = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.01, 1.15), runnerMat);
    mainRunner.position.set(0, 0.071, 0.1);
    mainRunner.receiveShadow = true;
    scene.add(mainRunner);

    const entranceHall = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.05, 4.6),
      new THREE.MeshStandardMaterial({ color: '#455462', roughness: 0.84 })
    );
    entranceHall.position.set(0, 0.045, 4.0);
    entranceHall.receiveShadow = true;
    scene.add(entranceHall);

    const entranceRunner = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.01, 4.4), runnerMat);
    entranceRunner.position.set(0, 0.071, 4.0);
    scene.add(entranceRunner);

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
        const initAfford = propsRef.current.state.cash >= lockedInfo.cost;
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

    // Outer Rectangular Perimeter Walls (Exact 16.8 × 12.6: X ∈ [-8.4, +8.4], Z ∈ [-6.3, +6.3])
    // Tall back North & West diorama walls; sleek low cutaway East & South parapet walls for ~26.5° yaw!
    addWallWithDoors(-8.4, -6.3, 8.4, -6.3, [], 1.5); // North back wall
    addWallWithDoors(-8.4, -6.3, -8.4, 6.3, [], 1.42); // West back-left wall
    addWallWithDoors(8.4, -6.3, 8.4, 6.3, [], 0.38); // East front-right cutaway wall
    addWallWithDoors(-8.4, 6.3, 8.4, 6.3, [{ pos: 0.0, width: 1.08 }], 0.38, 1.02); // South front cutaway wall + Qabulxona door

    // North Row Interior Partitions & North Corridor Wall (Z = -1.5)
    addWallWithDoors(-2.8, -6.3, -2.8, -1.5, [{ pos: -4.15, width: 0.92 }], 1.02, 0.88);
    addWallWithDoors(2.8, -6.3, 2.8, -1.5, [{ pos: -4.2, width: 1.05 }], 1.02, 0.88);
    addWallWithDoors(
      -8.4,
      -1.5,
      8.4,
      -1.5,
      [
        { pos: -4.4, width: 1.05 }, // Kesish #1 corridor door
        { pos: 0.0, width: 1.32 }, // Omborxona double corridor door
        { pos: 4.4, width: 1.05 }, // Maydalash #1 corridor door
      ],
      0.92,
      0.86
    );

    // Corridor-End Utility Bay Walls (X = -6.0 and X = +6.0, Z ∈ [-1.5, +1.7])
    addWallWithDoors(-6.0, -1.5, -6.0, 1.7, [{ pos: 0.1, width: 0.96 }], 0.96, 0.86);
    addWallWithDoors(6.0, -1.5, 6.0, 1.7, [{ pos: 0.1, width: 0.96 }], 0.96, 0.86);

    // South Corridor Wall (Z = +1.7) with Real Doors into South Rooms + Qabulxona Archway
    addWallWithDoors(
      -8.4,
      1.7,
      -0.6,
      1.7,
      [
        { pos: -5.25, width: 0.96 }, // Kesish #2 corridor door
        { pos: -2.55, width: 1.05 }, // Laboratoriya #1 corridor door
      ],
      0.78,
      0.84
    );
    addWallWithDoors(
      0.6,
      1.7,
      8.4,
      1.7,
      [
        { pos: 2.55, width: 1.05 }, // Maydalash #2 corridor door
        { pos: 5.25, width: 0.96 }, // Lab #2 corridor door
      ],
      0.78,
      0.84
    );
    addWallWithDoors(-0.6, 1.7, 0.6, 1.7, [{ pos: 0.0, width: 1.06 }], 0.92, 0.86);

    // South Row Interior Partitions (Z ∈ [+1.7, +6.3])
    addWallWithDoors(-4.5, 1.7, -4.5, 6.3, [], 0.92);
    addWallWithDoors(-0.6, 1.7, -0.6, 6.3, [], 0.92);
    addWallWithDoors(0.6, 1.7, 0.6, 6.3, [], 0.92);
    addWallWithDoors(4.5, 1.7, 4.5, 6.3, [], 0.92);

    // --- 5. Mount FULL High-Detail 3D Room Assemblies Inside Every Room! ---
    const kesish1Assembly = buildKesishInterior(disposableTextures, 0.49);
    kesish1Assembly.group.position.set(-0.08, 0, 0.04);
    roomMachineGroups.kesish_1.add(kesish1Assembly.group);

    const kesish2Assembly = buildKesishInterior(disposableTextures, 0.355);
    kesish2Assembly.group.position.set(-0.05, 0, 0.15);
    roomMachineGroups.kesish_2.add(kesish2Assembly.group);

    const ombor1Assembly = buildOmborInterior(disposableTextures, 0.49);
    ombor1Assembly.group.position.set(0.0, 0, 0.04);
    roomMachineGroups.ombor_1.add(ombor1Assembly.group);

    const maydalash1Assembly = buildMaydalashInterior(disposableTextures, 0.49);
    maydalash1Assembly.group.position.set(-0.08, 0, 0.04);
    roomMachineGroups.maydalash_1.add(maydalash1Assembly.group);

    const maydalash2Assembly = buildMaydalashInterior(disposableTextures, 0.35);
    maydalash2Assembly.group.position.set(-0.05, 0, 0.15);
    roomMachineGroups.maydalash_2.add(maydalash2Assembly.group);

    const lab1Assembly = buildLabInterior(disposableTextures, 0.47);
    lab1Assembly.group.position.set(0.06, 0, 0.15);
    roomMachineGroups.lab_1.add(lab1Assembly.group);

    const lab2Assembly = buildLabInterior(disposableTextures, 0.47);
    lab2Assembly.group.position.set(0.06, 0, 0.15);
    roomMachineGroups.lab_2.add(lab2Assembly.group);

    // Detailed Ombor kengaytma (Right Corridor-End Bay: Twin Filled Cobalt/Oak Archive Racks + Zone)
    {
      const g = roomMachineGroups.ombor_ext;
      const extZone = createDashedZoneGroup(1.85, 2.55);
      g.add(extZone);

      const rackBlueMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.48, metalness: 0.18 });
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.9 });
      const cutFaceMat = new THREE.MeshStandardMaterial({ color: 0xd0c9b9, roughness: 0.62 });
      const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd0dae3, roughness: 0.3, metalness: 0.55 });

      const buildExtRack = (rz: number, isArchive: boolean) => {
        const rg = new THREE.Group();
        rg.scale.setScalar(0.46);
        rg.position.set(0.35, 0, rz);
        const rw = 2.2;
        const rd = 0.95;
        const rh = 2.35;
        for (const rx of [-rw / 2, rw / 2]) {
          for (const z of [-rd / 2, rd / 2]) {
            const up = new THREE.Mesh(new THREE.BoxGeometry(0.11, rh, 0.11), rackBlueMat);
            up.position.set(rx, rh / 2, z);
            up.castShadow = true;
            rg.add(up);
          }
        }
        [0.32, 0.98, 1.64, 2.25].forEach((sy, idx) => {
          const sh = new THREE.Mesh(
            new THREE.BoxGeometry(rw + 0.05, 0.08, rd),
            idx === 3 ? rackBlueMat : oakMat
          );
          sh.position.y = sy;
          sh.castShadow = true;
          rg.add(sh);
          if (idx < 3) {
            for (let c = 0; c < 4; c++) {
              const item = isArchive
                ? createHalfCoreMesh(rockMat, cutFaceMat, 0.42, 0.1)
                : createCrushedGravelTrayMesh(stainlessMat, rockMat, rackBlueMat);
              item.position.set(-0.72 + c * 0.48, sy + 0.09, 0);
              if (isArchive) item.rotation.y = Math.PI / 2;
              rg.add(item);
            }
          }
        });
        return rg;
      };
      g.add(buildExtRack(-0.78, true));
      g.add(buildExtRack(0.78, false));
    }

    // Detailed Ta’mir ustaxonasi (Left Corridor-End Bay: Red Tool Chests, Diagnostic Bench, Spare Saw Blade & Parts Rack)
    {
      const g = roomMachineGroups.tamir_ustaxonasi;
      const mechZone = createDashedZoneGroup(1.85, 2.55);
      g.add(mechZone);

      const redChestMat = new THREE.MeshStandardMaterial({ color: '#c53030', roughness: 0.48 });
      const steelMat = new THREE.MeshStandardMaterial({ color: '#55606e', roughness: 0.52, metalness: 0.26 });
      const silverMat = new THREE.MeshStandardMaterial({ color: '#dce3ea', roughness: 0.28, metalness: 0.65 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.4 });

      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.68, 0.95), redChestMat);
      chest.position.set(-0.62, 0.34, -0.72);
      chest.castShadow = true;
      g.add(chest);
      for (const dy of [0.16, 0.34, 0.52]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.72), silverMat);
        handle.position.set(-0.38, dy, -0.72);
        g.add(handle);
      }

      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 1.18), steelMat);
      bench.position.set(-0.56, 0.24, 0.62);
      bench.castShadow = true;
      g.add(bench);
      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 1.24), oakMat);
      benchTop.position.set(-0.56, 0.51, 0.62);
      g.add(benchTop);

      // Spare diamond saw blade & yellow motor housing on diagnostic bench
      const spareBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14), silverMat);
      spareBlade.position.set(-0.54, 0.56, 0.42);
      g.add(spareBlade);
      const spareMotor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), yellowMat);
      spareMotor.position.set(-0.54, 0.64, 0.88);
      g.add(spareMotor);
    }

    // --- 6. Central Corridor Workers Carrying Core Crates & Pouches Between Doorways ---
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

    // Qabulxona Front Loading Dock -> Central Corridor -> Kesish #1 Doorway
    registerCorridorWorker(
      'crate',
      [
        [0.0, 6.0],
        [0.0, 0.3],
        [-4.4, 0.3],
        [-4.4, -1.3],
        [-4.4, 0.3],
        [0.0, 0.3],
      ],
      1.35,
      0
    );

    // Kesish #1 Doorway -> Omborxona Doorway -> Maydalash #1 Doorway
    registerCorridorWorker(
      'crate',
      [
        [-4.4, -0.35],
        [0.0, -0.35],
        [0.0, -1.3],
        [0.0, -0.35],
        [4.4, -0.35],
        [4.4, -1.3],
        [4.4, -0.35],
        [0.0, -0.35],
      ],
      1.3,
      2
    );

    // Omborxona Doorway -> Central Corridor -> Laboratoriya #1 Doorway
    registerCorridorWorker(
      'pouch',
      [
        [0.0, -1.2],
        [0.0, 0.65],
        [-2.55, 0.65],
        [-2.55, 1.85],
        [-2.55, 0.65],
        [0.0, 0.65],
      ],
      1.26,
      1
    );

    // Extra corridor runners unlocked with #2 expansion bays
    registerCorridorWorker(
      'crate',
      [
        [-5.25, 1.85],
        [-5.25, 0.5],
        [0.0, 0.5],
        [-5.25, 0.5],
      ],
      1.3,
      0,
      'kesish_2'
    );
    registerCorridorWorker(
      'pouch',
      [
        [2.55, 1.85],
        [2.55, 0.5],
        [-2.55, 0.5],
        [2.55, 0.5],
      ],
      1.3,
      0,
      'maydalash_2'
    );
    registerCorridorWorker(
      'pouch',
      [
        [0.0, -1.1],
        [0.0, 0.55],
        [5.25, 0.55],
        [5.25, 1.85],
        [5.25, 0.55],
        [0.0, 0.55],
      ],
      1.28,
      0,
      'lab_2'
    );

    // --- 7. Front Asphalt Street Haul Trucks Arriving at YUK QABUL & Returning to Konlar ---
    const truckCabMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.44 });
    const truckGlassMat = new THREE.MeshStandardMaterial({ color: '#84c5ec', roughness: 0.25 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.9 });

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
      const laneZ = dir === 1 ? 8.38 : 9.58;
      const startX = -11.2 + i * 4.4;
      roadTrucks.push(createDeliveryTruck(dir, laneZ, startX));
    }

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
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const currState = propsRef.current.state;
      const boostActive = currState.boostRemaining > 0;
      const boostMult = boostActive ? 2.0 : 1.0;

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
            const canAfford = info ? currState.cash >= info.cost : false;
            if (canAfford !== lockObj.lastAffordable) {
              lockObj.lastAffordable = canAfford;
              const nextTex = createLockedPriceFloorTexture(
                disposableTextures,
                lockObj.costText,
                canAfford
              );
              lockObj.decalMat.map = nextTex;
              lockObj.decalMat.needsUpdate = true;
              lockObj.padlockBodyMat.color.set(canAfford ? '#6ee7b7' : '#e2e8f0');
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
      const kesishParams = {
        sawLevel: currState.upgrades.saw,
        ovenLevel: currState.upgrades.oven,
        workerCount: currState.upgrades.workers,
        halfCoresStored: currState.halfCoresStored,
        boostActive,
      };
      kesish1Assembly.update(dt, now, kesishParams);
      if (roomMachineGroups.kesish_2.visible) {
        kesish2Assembly.update(dt, now, kesishParams);
      }

      ombor1Assembly.update(dt, now, {
        archiveCount: currState.halfCoresStored,
        duplicateCount: currState.duplicateCount,
        shelfLevel: currState.shelfLevel,
        workerCount: currState.upgrades.omborWorkers,
        arbitrationPending: currState.arbitrationPending,
        boostActive,
      });

      const maydalashParams = {
        crusherLevel: currState.upgrades.crusher,
        pulverizerLevel: currState.upgrades.pulverizer,
        workerCount: currState.upgrades.maydalashWorkers,
        driedQueue: currState.driedQueue,
        duplicateCount: currState.duplicateCount,
        boostActive,
      };
      maydalash1Assembly.update(dt, now, maydalashParams);
      if (roomMachineGroups.maydalash_2.visible) {
        maydalash2Assembly.update(dt, now, maydalashParams);
      }

      const labParams = {
        qaqcLevel: currState.qaqcLevel,
        analyzerLevel: currState.analyzerLevel,
        workerCount: currState.upgrades.labWorkers,
        labQueue: currState.labQueue,
        boostActive,
      };
      lab1Assembly.update(dt, now, labParams);
      if (roomMachineGroups.lab_2.visible) {
        lab2Assembly.update(dt, now, labParams);
      }

      // 4. Animate Central Corridor Workers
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
      const activeTruckCount = Math.min(MAX_VISIBLE_TRUCKS, Math.max(1, currState.truckCount));
      roadTrucks.forEach((tr, idx) => {
        const visible = idx < activeTruckCount;
        tr.group.visible = visible;
        if (!visible) return;

        if (tr.dockPause > 0) {
          tr.dockPause -= dt * boostMult;
          return;
        }

        if (tr.dir === 1 && !tr.unloadedThisTrip && Math.abs(tr.x - 0.0) < 0.18) {
          tr.unloadedThisTrip = true;
          tr.dockPause = 0.9;
          tr.cargoCrate.visible = false;
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onKonProduced(pt.x, pt.y);
          propsRef.current.onTruckDelivery();
          fallbackDeliveryTimer = 2.8;
          return;
        }

        tr.x += tr.dir * tr.speed * boostMult * dt;
        if (tr.dir === 1 && tr.x > 12.2) {
          tr.x = -12.2;
          tr.unloadedThisTrip = false;
          tr.cargoCrate.visible = true;
        } else if (tr.dir === -1 && tr.x < -12.2) {
          tr.x = 12.2;
          tr.cargoCrate.visible = false;
        }

        tr.group.position.x = tr.x;
        tr.wheels.forEach((wh) => {
          wh.rotation.z -= dt * 8 * boostMult;
        });
      });

      const konRate =
        (0.22 + (currState.rigCount - 1) * 0.09) *
        (1 + (currState.unlockedMines.length - 1) * 0.28) *
        boostMult;
      fallbackDeliveryTimer -= dt * konRate;
      if (fallbackDeliveryTimer <= 0) {
        fallbackDeliveryTimer = 2.5;
        const pt = projectToScreen(dockPopupWorld);
        propsRef.current.onKonProduced(pt.x, pt.y);
      }

      // 6. Indoor Pipeline Production Timers
      const kesishMult = currState.unlockedBays.includes('kesish_2') ? 1.8 : 1.0;
      const kesishSpeed =
        (0.26 + (currState.upgrades.saw - 1) * 0.05 + (currState.upgrades.oven - 1) * 0.05) *
        kesishMult *
        boostMult;
      kesishTimer -= dt * kesishSpeed;
      if (kesishTimer <= 0) {
        kesishTimer = 1.85;
        const pick =
          currState.unlockedBays.includes('kesish_2') && Math.random() < 0.45
            ? INDOOR_ROOMS[3]
            : INDOOR_ROOMS[0];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onKesishProduced(pt.x, pt.y);
      }

      const mayMult = currState.unlockedBays.includes('maydalash_2') ? 1.8 : 1.0;
      const maySpeed =
        (0.24 + (currState.upgrades.crusher - 1) * 0.05 + (currState.upgrades.pulverizer - 1) * 0.06) *
        mayMult *
        boostMult;
      maydalashTimer -= dt * maySpeed;
      if (maydalashTimer <= 0) {
        maydalashTimer = 1.95;
        const pick =
          currState.unlockedBays.includes('maydalash_2') && Math.random() < 0.45
            ? INDOOR_ROOMS[5]
            : INDOOR_ROOMS[2];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onMaydalashProduced(pt.x, pt.y);
      }

      const labMult = currState.unlockedBays.includes('lab_2') ? 1.85 : 1.0;
      const labSpeed =
        (0.22 + (currState.qaqcLevel - 1) * 0.05 + (currState.analyzerLevel - 1) * 0.06) *
        labMult *
        boostMult;
      labTimer -= dt * labSpeed;
      if (labTimer <= 0) {
        labTimer = 2.15;
        const pick =
          currState.unlockedBays.includes('lab_2') && Math.random() < 0.45
            ? INDOOR_ROOMS[6]
            : INDOOR_ROOMS[4];
        const pt = projectToScreen(pick.popupWorld);
        propsRef.current.onLabProduced(pt.x, pt.y);
      }

      // 7. Tight Rectangular Pan Clamping
      controls.update();
      const clampedX = Math.max(-7.2, Math.min(7.2, controls.target.x));
      const clampedY = Math.max(0.0, Math.min(0.6, controls.target.y));
      const clampedZ = Math.max(-5.0, Math.min(7.2, controls.target.z));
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
