import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isComplexRoomUnlocked, LOCKED_BAY_CATALOG } from '../game/bays';
import { formatMoney, MAX_VISIBLE_TRUCKS } from '../game/state';
import type { ComplexRoomId, ExpandableBayId, GameState } from '../game/types';

export interface ComplexSceneProps {
  state: GameState;
  selectedRoomId: ComplexRoomId | null;
  inspectorOpen: boolean;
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
 * Symmetrical Rectangular Building Footprint: 15.6 × 11.8 units
 * X ∈ [-7.8, +7.8], Z ∈ [-6.2, +5.6]
 * - North Row (Z ∈ [-6.2, -1.6], 3 rooms × 5.2 × 4.6): Kesish #1, Omborxona, Maydalash #1
 * - Central Corridor Band (Z ∈ [-1.6, +1.6], depth 3.2):
 *     Left Bay [-7.8, -5.6]: Ta’mir ustaxonasi (2.2 × 3.2)
 *     Wide Central Corridor [-5.6, +5.6]: #4a5560 (11.2 × 3.2) + Qabulxona Entrance [-0.6, +0.6] × [+1.6, +5.6]
 *     Right Bay [+5.6, +7.8]: Ombor kengaytma (2.2 × 3.2)
 * - South Row (Z ∈ [+1.6, +5.6], 4 rooms × 3.6 × 4.0): Kesish #2, Laboratoriya #1, Maydalash #2, Lab #2
 */
const INDOOR_ROOMS: IndoorRoomDef[] = [
  // North Row (3 spacious active rooms: 5.2 × 4.6 each)
  {
    id: 'kesish_1',
    plaqueNumber: '1',
    cx: -5.2,
    cz: -3.9,
    w: 5.2,
    d: 4.6,
    unlockedFloorHex: '#c8bfb0',
    plaquePos: [-7.15, -3.25],
    popupWorld: new THREE.Vector3(-5.2, 1.3, -4.5),
  },
  {
    id: 'ombor_1',
    plaqueNumber: '2',
    cx: 0.0,
    cz: -3.9,
    w: 5.2,
    d: 4.6,
    unlockedFloorHex: '#c4b69e',
    plaquePos: [-1.95, -3.25],
    popupWorld: new THREE.Vector3(0.0, 1.3, -3.9),
  },
  {
    id: 'maydalash_1',
    plaqueNumber: '3',
    cx: 5.2,
    cz: -3.9,
    w: 5.2,
    d: 4.6,
    unlockedFloorHex: '#b8bfc7',
    plaquePos: [3.25, -3.25],
    popupWorld: new THREE.Vector3(5.2, 1.3, -4.5),
  },

  // South Row (4 symmetrical rooms: 3.6 × 4.0 each, flanking 1.2 central Qabulxona hall)
  {
    id: 'kesish_2',
    plaqueNumber: '5',
    cx: -6.0,
    cz: 3.6,
    w: 3.6,
    d: 4.0,
    unlockedFloorHex: '#c8bfb0',
    plaquePos: [-7.2, 2.85],
    popupWorld: new THREE.Vector3(-6.0, 1.25, 4.1),
    bayId: 'kesish_2',
  },
  {
    id: 'lab_1',
    plaqueNumber: '4',
    cx: -2.4,
    cz: 3.6,
    w: 3.6,
    d: 4.0,
    unlockedFloorHex: '#dce6ea',
    plaquePos: [-3.6, 2.85],
    popupWorld: new THREE.Vector3(-2.4, 1.3, 4.2),
  },
  {
    id: 'maydalash_2',
    plaqueNumber: '6',
    cx: 2.4,
    cz: 3.6,
    w: 3.6,
    d: 4.0,
    unlockedFloorHex: '#b8bfc7',
    plaquePos: [1.2, 2.85],
    popupWorld: new THREE.Vector3(2.4, 1.25, 4.1),
    bayId: 'maydalash_2',
  },
  {
    id: 'lab_2',
    plaqueNumber: '7',
    cx: 6.0,
    cz: 3.6,
    w: 3.6,
    d: 4.0,
    unlockedFloorHex: '#dce6ea',
    plaquePos: [4.8, 2.85],
    popupWorld: new THREE.Vector3(6.0, 1.25, 4.1),
    bayId: 'lab_2',
  },

  // Symmetrical Corridor-End Utility Bays (2.2 × 3.2 each)
  {
    id: 'tamir_ustaxonasi',
    plaqueNumber: '8',
    cx: -6.7,
    cz: 0.0,
    w: 2.2,
    d: 3.2,
    unlockedFloorHex: '#c2c8ce',
    plaquePos: [-7.25, -0.85],
    popupWorld: new THREE.Vector3(-6.7, 1.2, 0.0),
    bayId: 'tamir_ustaxonasi',
  },
  {
    id: 'ombor_ext',
    plaqueNumber: '9',
    cx: 6.7,
    cz: 0.0,
    w: 2.2,
    d: 3.2,
    unlockedFloorHex: '#c4b69e',
    plaquePos: [7.25, -0.85],
    popupWorld: new THREE.Vector3(6.7, 1.2, 0.0),
    bayId: 'ombor_ext',
  },
];

interface CapsuleWorker {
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

interface PuffParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createTiledFloorTexture(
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
  return tex;
}

function createPlaqueTexture(numText: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Neat rounded walnut/brass square plaque
  ctx.fillStyle = 'rgba(74, 52, 37, 0.88)';
  ctx.beginPath();
  ctx.roundRect(10, 10, size - 20, size - 20, 22);
  ctx.fill();

  ctx.strokeStyle = '#d9b36c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(10, 10, size - 20, size - 20, 22);
  ctx.stroke();

  ctx.fillStyle = '#fbf2df';
  ctx.font = '800 62px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numText, size / 2, size / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLockedPriceFloorTexture(priceText: string, affordable: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle floor boundary dashed card painted directly on dark room floor
  ctx.strokeStyle = affordable ? 'rgba(110, 231, 183, 0.42)' : 'rgba(226, 232, 240, 0.18)';
  ctx.lineWidth = 7;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.roundRect(28, 28, size - 56, size - 56, 44);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp single-line price text painted directly below the 3D flat padlock mesh
  ctx.fillStyle = affordable ? '#6ee7b7' : '#f6cf73';
  ctx.font = '800 92px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(priceText, size / 2, 332);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDockStencilTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c636b';
  ctx.fillRect(0, 0, w, h);

  // Safety yellow diagonal border stripes
  ctx.strokeStyle = '#f2b830';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = 'rgba(248, 217, 138, 0.88)';
  ctx.font = '800 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YUK QABUL', w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ComplexScene({
  state,
  selectedRoomId,
  inspectorOpen,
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

    // --- Isometric Camera & Clamped Touch Pan / Pinch-Zoom ---
    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      180
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.0;
    controls.minAzimuthAngle = -0.35;
    controls.maxAzimuthAngle = 0.35;
    controls.minDistance = 13;
    controls.maxDistance = 54;
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    const overviewTarget = new THREE.Vector3(0.0, 0.15, 0.85);
    const overviewOffset = new THREE.Vector3(0.35, 31.4, 30.2);

    const updateOverviewFraming = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        // Mobile portrait (390x844): frame entire 15.6-wide symmetrical building cleanly
        camera.fov = 45;
        overviewOffset.set(0.35, 31.4, 30.2);
        controls.maxDistance = 54;
      } else if (aspect < 1.1) {
        camera.fov = 38;
        overviewOffset.set(0.35, 24.0, 22.5);
        controls.maxDistance = 44;
      } else {
        camera.fov = 34;
        overviewOffset.set(0.35, 20.8, 19.4);
        controls.maxDistance = 40;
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

    // --- Bright, Inviting Daylight Lighting (Zero Harsh Black Shadows) ---
    const ambientLight = new THREE.AmbientLight(0xfff8ee, 0.42);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0xb8a892, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff3dc, 1.5);
    sunLight.position.set(13, 25, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    const sc = 13.5;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    // --- 1. Exterior Yard (#a89f91), Sidewalk Curb, Qabulxona Dock, Asphalt Street & Stylized Trees ---
    const yardTex = createTiledFloorTexture('#a89f91', '#9a9082', 8);
    yardTex.repeat.set(6, 5);
    disposableTextures.push(yardTex);

    const yardSlab = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 0.3, 19.2),
      new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.9 })
    );
    yardSlab.position.set(0, -0.15, 1.2);
    yardSlab.receiveShadow = true;
    scene.add(yardSlab);

    // Building concrete foundation plinth (exact 15.88 × 12.08 trim under 15.6 × 11.8 building)
    const foundationMesh = new THREE.Mesh(
      new THREE.BoxGeometry(15.86, 0.08, 12.06),
      new THREE.MeshStandardMaterial({ color: '#82796c', roughness: 0.85 })
    );
    foundationMesh.position.set(0, 0.02, -0.3);
    foundationMesh.receiveShadow = true;
    scene.add(foundationMesh);

    // Front sidewalk & raised curb (Z ∈ [+5.6, +6.95])
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#cfc8bc', roughness: 0.86 });
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.07, 1.35), sidewalkMat);
    sidewalk.position.set(0, 0.035, 6.275);
    sidewalk.receiveShadow = true;
    scene.add(sidewalk);

    const curbMat = new THREE.MeshStandardMaterial({ color: '#b6afa2', roughness: 0.82 });
    const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.09, 0.16), curbMat);
    frontCurb.position.set(0, 0.045, 6.95);
    frontCurb.receiveShadow = true;
    scene.add(frontCurb);

    // Asphalt road in front (Z ∈ [+6.95, +9.45]) + painted lane dashes
    const asphaltRoad = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 0.04, 2.5),
      new THREE.MeshStandardMaterial({ color: '#353b43', roughness: 0.92 })
    );
    asphaltRoad.position.set(0, 0.02, 8.2);
    asphaltRoad.receiveShadow = true;
    scene.add(asphaltRoad);

    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.09, 0.22), curbMat);
    southCurb.position.set(0, 0.045, 9.52);
    southCurb.receiveShadow = true;
    scene.add(southCurb);

    const dashMat = new THREE.MeshStandardMaterial({ color: '#f1c644', roughness: 0.65 });
    const dashGeo = new THREE.BoxGeometry(0.95, 0.015, 0.11);
    for (let dx = -9.5; dx <= 9.5; dx += 2.1) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(dx, 0.048, 8.2);
      scene.add(dash);
    }

    // Front Qabulxona / Yuk qabul loading dock pad (X ∈ [-1.45, +1.45], Z ∈ [+5.65, +6.82])
    const dockTex = createDockStencilTexture();
    disposableTextures.push(dockTex);
    const dockPad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 1.05),
      new THREE.MeshStandardMaterial({ map: dockTex, roughness: 0.85 })
    );
    dockPad.rotation.x = -Math.PI / 2;
    dockPad.position.set(0, 0.076, 6.24);
    dockPad.receiveShadow = true;
    scene.add(dockPad);

    // Oak shipping pallet + incoming raw core crates at Qabulxona
    const oakMat = new THREE.MeshStandardMaterial({ color: '#b87b3b', roughness: 0.78 });
    const dockPallet = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.56), oakMat);
    dockPallet.position.set(-0.92, 0.11, 6.24);
    dockPallet.castShadow = true;
    scene.add(dockPallet);

    const dockCrateA = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.2, 0.24),
      new THREE.MeshStandardMaterial({ color: '#cfa065', roughness: 0.75 })
    );
    dockCrateA.position.set(-1.05, 0.25, 6.24);
    dockCrateA.castShadow = true;
    scene.add(dockCrateA);

    const dockCrateB = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.2, 0.24),
      new THREE.MeshStandardMaterial({ color: '#c49256', roughness: 0.75 })
    );
    dockCrateB.position.set(-0.74, 0.25, 6.24);
    dockCrateB.castShadow = true;
    scene.add(dockCrateB);

    // Safety yellow bollards flanking Qabulxona
    const bollardMat = new THREE.MeshStandardMaterial({ color: '#f5b82e', roughness: 0.5 });
    const bollardGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10);
    [-1.52, 1.52].forEach((bx) => {
      const b = new THREE.Mesh(bollardGeo, bollardMat);
      b.position.set(bx, 0.24, 6.72);
      b.castShadow = true;
      scene.add(b);
    });

    // Stylized Low-Poly Trees in neat concrete planters
    const planterMat = new THREE.MeshStandardMaterial({ color: '#dfd9ce', roughness: 0.85 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#6b4f38', roughness: 0.95 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a5234', roughness: 0.88 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: '#4d9c5b', roughness: 0.78 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: '#3d834a', roughness: 0.8 });

    const addStylizedTree = (tx: number, tz: number, scale = 1.0) => {
      const g = new THREE.Group();
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.82), planterMat);
      planter.position.y = 0.11;
      planter.castShadow = true;
      planter.receiveShadow = true;
      g.add(planter);

      const soil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.68), soilMat);
      soil.position.y = 0.22;
      g.add(soil);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.58, 7), trunkMat);
      trunk.position.y = 0.5;
      trunk.castShadow = true;
      g.add(trunk);

      const crownLower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), leafMatA);
      crownLower.position.y = 0.96;
      crownLower.castShadow = true;
      g.add(crownLower);

      const crownTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMatB);
      crownTop.position.set(0.06, 1.32, -0.04);
      crownTop.castShadow = true;
      g.add(crownTop);

      g.position.set(tx, 0.04, tz);
      g.scale.setScalar(scale);
      scene.add(g);
    };

    addStylizedTree(-9.3, -3.6, 1.05);
    addStylizedTree(-9.3, 2.4, 1.05);
    addStylizedTree(9.3, -3.6, 1.05);
    addStylizedTree(9.3, 2.4, 1.05);
    addStylizedTree(-5.9, 6.28, 0.72);
    addStylizedTree(5.9, 6.28, 0.72);

    // --- 2. Wide Central Walkway Corridor (#4a5560, width 3.2 units) + Qabulxona Hall ---
    const corridorTex = createTiledFloorTexture('#4a5560', '#3f4953', 6);
    corridorTex.repeat.set(7, 2);
    disposableTextures.push(corridorTex);
    const corridorMat = new THREE.MeshStandardMaterial({ map: corridorTex, roughness: 0.84 });

    // Main horizontal corridor: X ∈ [-5.6, +5.6], Z ∈ [-1.6, +1.6] (11.2 × 3.2)
    const mainCorridor = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.05, 3.2), corridorMat);
    mainCorridor.position.set(0, 0.045, 0.0);
    mainCorridor.receiveShadow = true;
    scene.add(mainCorridor);

    // Subtle center walkway runner along main corridor
    const runnerMat = new THREE.MeshStandardMaterial({ color: '#566370', roughness: 0.82 });
    const mainRunner = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.01, 1.15), runnerMat);
    mainRunner.position.set(0, 0.071, 0.0);
    mainRunner.receiveShadow = true;
    scene.add(mainRunner);

    // Front Qabulxona entrance hall: X ∈ [-0.6, +0.6], Z ∈ [+1.6, +5.6] (1.2 × 4.0)
    const entranceHall = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.05, 4.0),
      new THREE.MeshStandardMaterial({ color: '#4a5560', roughness: 0.84 })
    );
    entranceHall.position.set(0, 0.045, 3.6);
    entranceHall.receiveShadow = true;
    scene.add(entranceHall);

    const entranceRunner = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.01, 3.8), runnerMat);
    entranceRunner.position.set(0, 0.071, 3.6);
    entranceRunner.receiveShadow = true;
    scene.add(entranceRunner);

    // Tiny decorative potted plants tucked neatly in corridor corners
    const addMiniCorridorPlant = (px: number, pz: number) => {
      const p = new THREE.Group();
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.085, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.8 })
      );
      pot.position.y = 0.09;
      pot.castShadow = true;
      p.add(pot);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafMatA);
      bush.position.y = 0.25;
      bush.castShadow = true;
      p.add(bush);
      p.position.set(px, 0.07, pz);
      scene.add(p);
    };
    addMiniCorridorPlant(-5.25, -1.25);
    addMiniCorridorPlant(5.25, -1.25);
    addMiniCorridorPlant(-1.0, 1.25);
    addMiniCorridorPlant(1.0, 1.25);

    // --- 3. Nine Symmetrical Indoor Rooms: Floors, Flat Floor Plaques, Locked Floor Decals & Hitboxes ---
    const lockedDarkTex = createTiledFloorTexture('#262a31', '#2f353e', 5);
    disposableTextures.push(lockedDarkTex);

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

    const lockedFloorMat = new THREE.MeshStandardMaterial({
      map: lockedDarkTex,
      roughness: 0.92,
    });
    const hitboxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const selectionGoldMat = new THREE.MeshStandardMaterial({
      color: '#f5b82e',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });

    INDOOR_ROOMS.forEach((def) => {
      const tileTex = createTiledFloorTexture(def.unlockedFloorHex, '#9d9588', 5);
      tileTex.repeat.set(Math.max(1, Math.round(def.w / 1.8)), Math.max(1, Math.round(def.d / 1.8)));
      disposableTextures.push(tileTex);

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

      // Tiny flat floor number plaque (1..9) tucked near doorway corner (ONLY shown when unlocked)
      const plaqueTex = createPlaqueTexture(def.plaqueNumber);
      disposableTextures.push(plaqueTex);
      const plaqueMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.56),
        new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
      );
      plaqueMesh.rotation.x = -Math.PI / 2;
      plaqueMesh.position.set(def.plaquePos[0], 0.074, def.plaquePos[1]);
      plaqueMesh.visible = isUnlockedInit;
      scene.add(plaqueMesh);
      roomUnlockedPlaques[def.id] = plaqueMesh;

      // Selected room golden floor perimeter frame
      const frameGroup = new THREE.Group();
      const fw = def.w - 0.24;
      const fd = def.d - 0.24;
      const barT = 0.075;
      const nBar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.02, barT), selectionGoldMat);
      nBar.position.set(def.cx, 0.078, def.cz - fd / 2);
      const sBar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.02, barT), selectionGoldMat);
      sBar.position.set(def.cx, 0.078, def.cz + fd / 2);
      const wBar = new THREE.Mesh(new THREE.BoxGeometry(barT, 0.02, fd), selectionGoldMat);
      wBar.position.set(def.cx - fw / 2, 0.078, def.cz);
      const eBar = new THREE.Mesh(new THREE.BoxGeometry(barT, 0.02, fd), selectionGoldMat);
      eBar.position.set(def.cx + fw / 2, 0.078, def.cz);
      frameGroup.add(nBar, sBar, wBar, eBar);
      frameGroup.visible = propsRef.current.selectedRoomId === def.id;
      scene.add(frameGroup);
      roomSelectionFrames[def.id] = frameGroup;

      // Locked room flat 3D matte padlock + single-line floor price CanvasTexture (ZERO floating HTML!)
      const lockedInfo = LOCKED_BAY_CATALOG[def.id];
      if (lockedInfo) {
        const lockGroup = new THREE.Group();
        const costText = formatMoney(lockedInfo.cost);
        const initAfford = propsRef.current.state.cash >= lockedInfo.cost;
        const decalTex = createLockedPriceFloorTexture(costText, initAfford);
        disposableTextures.push(decalTex);

        const decalSize = Math.min(def.w, def.d) * 0.76;
        const decalZ = def.cz - 0.18;
        const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true });
        const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(decalSize, decalSize), decalMat);
        decalPlane.rotation.x = -Math.PI / 2;
        decalPlane.position.set(def.cx, 0.073, decalZ);
        lockGroup.add(decalPlane);

        // Flat matte 3D padlock token resting cleanly on the dark floor above the painted price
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
        padlockToken.position.set(def.cx, 0.074, decalZ - decalSize * 0.13);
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

      // Machine container group for this room
      const mGroup = new THREE.Group();
      mGroup.visible = isUnlockedInit;
      scene.add(mGroup);
      roomMachineGroups[def.id] = mGroup;

      // Invisible tap/raycast hitbox covering the room interior
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(def.w - 0.16, 1.1, def.d - 0.16),
        hitboxMat
      );
      hitMesh.position.set(def.cx, 0.55, def.cz);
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
      bodyH = 1.47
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
      pos: number; // X coordinate along horizontal wall, or Z coordinate along vertical wall
      width: number;
    }

    const addWallWithDoors = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      doors: DoorSpec[] = [],
      bodyH = 1.26,
      doorFrameH?: number
    ) => {
      const doorH = doorFrameH ?? Math.max(0.86, bodyH - 0.18);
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

          // Real Door Frame: Walnut Jambs + Transom Cream Header + Walnut Lintel + Top Cap + Threshold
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
            transom.castShadow = true;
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
            transom.castShadow = true;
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

    // Outer Rectangular Perimeter Walls (Exact 15.6 × 11.8: X ∈ [-7.8, +7.8], Z ∈ [-6.2, +5.6])
    addWallWithDoors(-7.8, -6.2, 7.8, -6.2, [], 1.47); // Tall back North exterior wall
    addWallWithDoors(-7.8, -6.2, -7.8, 5.6, [], 1.24); // West exterior wall
    addWallWithDoors(7.8, -6.2, 7.8, 5.6, [], 1.24); // East exterior wall
    // Low cutaway front South facade (0.38 body + walnut cap) with full Qabulxona walnut entrance portal!
    addWallWithDoors(-7.8, 5.6, 7.8, 5.6, [{ pos: 0.0, width: 1.08 }], 0.38, 1.08);

    // North Row Interior Partition Walls & North Corridor Wall (Z = -1.6)
    addWallWithDoors(-2.6, -6.2, -2.6, -1.6, [{ pos: -4.2, width: 0.86 }], 1.32, 1.06);
    addWallWithDoors(2.6, -6.2, 2.6, -1.6, [{ pos: -4.2, width: 0.86 }], 1.32, 1.06);
    addWallWithDoors(
      -7.8,
      -1.6,
      7.8,
      -1.6,
      [
        { pos: -4.1, width: 1.04 }, // Kesish #1 corridor door
        { pos: 0.0, width: 1.32 }, // Omborxona double corridor door
        { pos: 4.1, width: 1.04 }, // Maydalash #1 corridor door
      ],
      1.04,
      0.88
    );

    // Corridor-End Utility Bay Walls (X = -5.6 and X = +5.6, Z ∈ [-1.6, +1.6])
    addWallWithDoors(-5.6, -1.6, -5.6, 1.6, [{ pos: 0.0, width: 0.96 }], 1.08, 0.9);
    addWallWithDoors(5.6, -1.6, 5.6, 1.6, [{ pos: 0.0, width: 0.96 }], 1.08, 0.9);

    // South Corridor Wall (Z = +1.6) with Real Doors into South Rooms + Open Qabulxona Archway
    addWallWithDoors(
      -7.8,
      1.6,
      -0.6,
      1.6,
      [
        { pos: -4.9, width: 0.94 }, // Kesish #2 corridor door
        { pos: -2.4, width: 1.04 }, // Laboratoriya #1 corridor door
      ],
      0.82,
      0.88
    );
    addWallWithDoors(
      0.6,
      1.6,
      7.8,
      1.6,
      [
        { pos: 2.4, width: 1.04 }, // Maydalash #2 corridor door
        { pos: 4.9, width: 0.94 }, // Lab #2 corridor door
      ],
      0.82,
      0.88
    );
    // Walnut portal archway over Qabulxona hall junction (X ∈ [-0.6, +0.6], Z = +1.6)
    addWallWithDoors(-0.6, 1.6, 0.6, 1.6, [{ pos: 0.0, width: 1.06 }], 1.04, 0.92);

    // South Row Interior Partitions (Z ∈ [+1.6, +5.6])
    addWallWithDoors(-4.2, 1.6, -4.2, 5.6, [], 1.04);
    addWallWithDoors(-0.6, 1.6, -0.6, 5.6, [], 1.04);
    addWallWithDoors(0.6, 1.6, 0.6, 5.6, [], 1.04);
    addWallWithDoors(4.2, 1.6, 4.2, 5.6, [], 1.04);

    // --- 5. Miniature Equipment (0.58x Scale, Tucked Against Back/Side Walls, >60% Open Floor!) ---
    const steelMat = new THREE.MeshStandardMaterial({ color: '#55606e', roughness: 0.55, metalness: 0.25 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#3b4450', roughness: 0.6, metalness: 0.3 });
    const yellowMachMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.45 });
    const ovenOrangeMat = new THREE.MeshStandardMaterial({ color: '#e86a24', roughness: 0.48 });
    const ovenGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffbe4d',
      emissive: '#ff981a',
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    const emeraldBeltMat = new THREE.MeshStandardMaterial({ color: '#2e8b57', roughness: 0.65 });
    const cobaltRackMat = new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: 0.52 });
    const tealMachMat = new THREE.MeshStandardMaterial({ color: '#2c7a7b', roughness: 0.45 });
    const whiteBenchMat = new THREE.MeshStandardMaterial({ color: '#eef3f7', roughness: 0.4 });
    const silverBladeMat = new THREE.MeshStandardMaterial({ color: '#dce3ea', roughness: 0.28, metalness: 0.7 });

    const spinningBlades: THREE.Mesh[] = [];
    const shakingPlates: { mesh: THREE.Mesh; baseX: number; phase: number }[] = [];
    const spinningRings: THREE.Group[] = [];
    const scanBeams: { mesh: THREE.Mesh; baseX: number; phase: number }[] = [];
    const ovenChimneys: THREE.Vector3[] = [];

    // Helper: Miniature Kesish Station (0.58x scale along back wall — leaves wide open floor!)
    const populateKesishRoom = (cx: number, backZ: number, roomId: 'kesish_1' | 'kesish_2') => {
      const g = roomMachineGroups[roomId];
      const eq = new THREE.Group();
      eq.scale.setScalar(0.58);
      eq.position.set(cx, 0.07, backZ);

      // Slim back-wall emerald conveyor connecting saw -> oven
      const belt = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.52), emeraldBeltMat);
      belt.position.set(-0.2, 0.42, 0);
      belt.castShadow = true;
      eq.add(belt);

      for (const lx of [-1.7, -0.2, 1.3]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.46), darkSteelMat);
        leg.position.set(lx, 0.19, 0);
        eq.add(leg);
      }

      // Compact Yellow Diamond Saw (-1.25)
      const sawHousing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 0.82), yellowMachMat);
      sawHousing.position.set(-1.25, 0.72, 0);
      sawHousing.castShadow = true;
      eq.add(sawHousing);

      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), silverBladeMat);
      blade.rotation.x = Math.PI / 2;
      blade.position.set(-1.25, 0.92, 0.22);
      eq.add(blade);
      spinningBlades.push(blade);

      // Compact 105°C Orange Oven (+0.75)
      const ovenBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 0.98), ovenOrangeMat);
      ovenBody.position.set(0.75, 0.58, 0);
      ovenBody.castShadow = true;
      eq.add(ovenBody);

      const ovenWindow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.06), ovenGlowMat);
      ovenWindow.position.set(0.75, 0.66, 0.48);
      eq.add(ovenWindow);

      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.45, 10), darkSteelMat);
      chimney.position.set(0.75, 1.36, -0.15);
      eq.add(chimney);
      ovenChimneys.push(new THREE.Vector3(cx + 0.75 * 0.58, 1.0, backZ - 0.08));

      // Small neat wooden tray shelf tucked on far right
      const trayShelf = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.56), oakMat);
      trayShelf.position.set(2.15, 0.39, 0.05);
      trayShelf.castShadow = true;
      eq.add(trayShelf);

      g.add(eq);
    };

    populateKesishRoom(-5.2, -5.45, 'kesish_1');
    populateKesishRoom(-6.0, 4.95, 'kesish_2');

    // Helper: Miniature Omborxona Central Hub (2 neat blue/oak racks against back wall + glowing Arbitraj desk)
    const arbitrajRingMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
    });
    let arbitrajRingMesh: THREE.Mesh | null = null;

    const populateOmborMain = () => {
      const g = roomMachineGroups.ombor_1;

      const buildMiniRack = (rx: number, rz: number) => {
        const rack = new THREE.Group();
        rack.scale.setScalar(0.6);
        rack.position.set(rx, 0.07, rz);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.38, 0.72), cobaltRackMat);
        frame.position.y = 0.69;
        frame.castShadow = true;
        rack.add(frame);

        for (const sy of [0.36, 0.76, 1.14]) {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.76), oakMat);
          plank.position.y = sy;
          rack.add(plank);
        }
        return rack;
      };

      // Tucked neatly against north wall (Z = -5.55), leaving >65% open warm oak floor!
      g.add(buildMiniRack(-1.35, -5.55));
      g.add(buildMiniRack(1.35, -5.55));

      // Compact central Arbitraj inspection desk
      const deskGroup = new THREE.Group();
      deskGroup.scale.setScalar(0.6);
      deskGroup.position.set(0.0, 0.07, -3.75);

      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 0.85), oakMat);
      deskTop.position.y = 0.66;
      deskTop.castShadow = true;
      deskGroup.add(deskTop);

      const deskBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.6, 0.68), steelMat);
      deskBase.position.y = 0.3;
      deskBase.castShadow = true;
      deskGroup.add(deskBase);

      // Tiny sample box & brass scale on Arbitraj desk
      const sampleBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.28), yellowMachMat);
      sampleBox.position.set(-0.28, 0.8, 0);
      deskGroup.add(sampleBox);

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.02, 28), arbitrajRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      deskGroup.add(ring);
      arbitrajRingMesh = ring;

      g.add(deskGroup);
    };
    populateOmborMain();

    // Ombor kengaytma (corridor-end archive bay when unlocked)
    {
      const g = roomMachineGroups.ombor_ext;
      const rack = new THREE.Group();
      rack.scale.setScalar(0.55);
      rack.position.set(7.15, 0.07, 0.0);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.35, 3.6), cobaltRackMat);
      frame.position.y = 0.68;
      frame.castShadow = true;
      rack.add(frame);
      for (const sy of [0.38, 0.8, 1.16]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 3.4), oakMat);
        plank.position.y = sy;
        rack.add(plank);
      }
      g.add(rack);
    }

    // Helper: Miniature Maydalash Station (0.58x scale: 2–3 mm Crusher + Bo‘lgich + 0.074 mm Teal Pulverizer)
    const populateMaydalashRoom = (cx: number, backZ: number, roomId: 'maydalash_1' | 'maydalash_2', compact = false) => {
      const g = roomMachineGroups[roomId];
      const eq = new THREE.Group();
      eq.scale.setScalar(compact ? 0.52 : 0.58);
      eq.position.set(cx, 0.07, backZ);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.48), emeraldBeltMat);
      belt.position.set(0, 0.38, 0);
      belt.castShadow = true;
      eq.add(belt);

      // 1. Jaw Crusher (2–3 mm) on left (-1.45)
      const crusherBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 0.86), darkSteelMat);
      crusherBody.position.set(-1.45, 0.46, 0);
      crusherBody.castShadow = true;
      eq.add(crusherBody);

      const jawPlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.72), yellowMachMat);
      jawPlate.position.set(-1.45, 0.98, 0);
      jawPlate.castShadow = true;
      eq.add(jawPlate);
      shakingPlates.push({ mesh: jawPlate, baseX: -1.45, phase: compact ? 1.7 : 0.0 });

      // 2. Stainless Bo‘lgich Splitter (0.0)
      const splitter = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.76, 0.72),
        new THREE.MeshStandardMaterial({ color: '#b7c2cc', roughness: 0.35, metalness: 0.45 })
      );
      splitter.position.set(0.0, 0.56, 0);
      splitter.castShadow = true;
      eq.add(splitter);

      // 3. Teal Ring Pulverizer (0.074 mm) on right (+1.48)
      const pulvGroup = new THREE.Group();
      pulvGroup.position.set(1.48, 0.0, 0);
      const pulvDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.78, 18), tealMachMat);
      pulvDrum.position.y = 0.39;
      pulvDrum.castShadow = true;
      pulvGroup.add(pulvDrum);

      const rotorGroup = new THREE.Group();
      rotorGroup.position.y = 0.81;
      const rotorBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.16), yellowMachMat);
      rotorGroup.add(rotorBar);
      pulvGroup.add(rotorGroup);
      spinningRings.push(rotorGroup);

      eq.add(pulvGroup);
      g.add(eq);
    };

    populateMaydalashRoom(5.2, -5.45, 'maydalash_1', false);
    populateMaydalashRoom(2.4, 4.95, 'maydalash_2', true);

    // Helper: Miniature Laboratoriya (0.58x scale: QA/QC Vial Bench + Glowing Teal Spectrometer)
    const vialAmberMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.8,
    });
    const vialSkyMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.7,
    });
    const vialBlueMat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#2563eb',
      emissiveIntensity: 0.8,
    });
    const laserCyanMat = new THREE.MeshStandardMaterial({
      color: '#5eead4',
      emissive: '#14b8a6',
      emissiveIntensity: 1.3,
    });

    const populateLabRoom = (cx: number, backZ: number, roomId: 'lab_1' | 'lab_2') => {
      const g = roomMachineGroups[roomId];
      const eq = new THREE.Group();
      eq.scale.setScalar(0.56);
      eq.position.set(cx, 0.07, backZ);

      // QA/QC Bench (-1.15)
      const qaqcBench = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.76, 0.76), whiteBenchMat);
      qaqcBench.position.set(-1.15, 0.38, 0);
      qaqcBench.castShadow = true;
      eq.add(qaqcBench);

      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.82), tealMachMat);
      benchTop.position.set(-1.15, 0.79, 0);
      eq.add(benchTop);

      // 3 Tiny Glowing Control Vials (Standart, Blank, Dublikat)
      const vialGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.24, 10);
      const v1 = new THREE.Mesh(vialGeo, vialAmberMat);
      v1.position.set(-1.45, 0.95, 0);
      const v2 = new THREE.Mesh(vialGeo, vialSkyMat);
      v2.position.set(-1.15, 0.95, 0);
      const v3 = new THREE.Mesh(vialGeo, vialBlueMat);
      v3.position.set(-0.85, 0.95, 0);
      eq.add(v1, v2, v3);

      // Teal Spectrometer (+1.15)
      const specBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.76, 0.8), whiteBenchMat);
      specBase.position.set(1.15, 0.38, 0);
      specBase.castShadow = true;
      eq.add(specBase);

      const specHood = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.56, 0.68), tealMachMat);
      specHood.position.set(1.15, 1.04, -0.02);
      specHood.castShadow = true;
      eq.add(specHood);

      const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.06), laserCyanMat);
      scanBeam.position.set(1.15, 0.98, 0.34);
      eq.add(scanBeam);
      scanBeams.push({ mesh: scanBeam, baseX: 1.15, phase: roomId === 'lab_1' ? 0 : 1.5 });

      g.add(eq);
    };

    populateLabRoom(-2.4, 4.95, 'lab_1');
    populateLabRoom(6.0, 4.95, 'lab_2');

    // Ta’mir ustaxonasi (left corridor-end mechanic toolbay when unlocked)
    {
      const g = roomMachineGroups.tamir_ustaxonasi;
      const eq = new THREE.Group();
      eq.scale.setScalar(0.56);
      eq.position.set(-7.2, 0.07, 0.0);

      const toolCabinet = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 1.15, 1.85),
        new THREE.MeshStandardMaterial({ color: '#c53030', roughness: 0.5 })
      );
      toolCabinet.position.set(0, 0.58, -0.65);
      toolCabinet.castShadow = true;
      eq.add(toolCabinet);

      const workTable = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.72, 1.45), steelMat);
      workTable.position.set(0.05, 0.36, 1.2);
      workTable.castShadow = true;
      eq.add(workTable);

      g.add(eq);
    }

    // --- 6. Cute Miniature Capsule Workers Walking Smoothly Along Corridor & Rooms ---
    const overallMat = new THREE.MeshStandardMaterial({ color: '#2f75c4', roughness: 0.65 });
    const whiteCoatMat = new THREE.MeshStandardMaterial({ color: '#f3f7fa', roughness: 0.55 });
    const hardhatMat = new THREE.MeshStandardMaterial({ color: '#ffd026', roughness: 0.42 });
    const labCapMat = new THREE.MeshStandardMaterial({ color: '#38b2ac', roughness: 0.5 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f2c394', roughness: 0.65 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#2d343d', roughness: 0.85 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: '#38b2ac', roughness: 0.45 });

    const createCapsuleWorker = (
      variant: 'hardhat' | 'labcoat',
      cargo: 'crate' | 'pouch' | 'none'
    ) => {
      const root = new THREE.Group();
      root.scale.setScalar(0.56);

      const bodyMat = variant === 'labcoat' ? whiteCoatMat : overallMat;
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 6, 12), bodyMat);
      torso.position.y = 0.56;
      torso.castShadow = true;
      root.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), skinMat);
      head.position.y = 0.92;
      head.castShadow = true;
      root.add(head);

      if (variant === 'hardhat') {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.172, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          hardhatMat
        );
        dome.position.y = 0.95;
        root.add(dome);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 12), hardhatMat);
        brim.position.y = 0.95;
        root.add(brim);
      } else {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
          labCapMat
        );
        cap.position.y = 0.96;
        root.add(cap);
      }

      const legGeo = new THREE.CapsuleGeometry(0.065, 0.18, 4, 8);
      const leftLeg = new THREE.Mesh(legGeo, bootMat);
      leftLeg.position.set(-0.085, 0.2, 0);
      const rightLeg = new THREE.Mesh(legGeo, bootMat);
      rightLeg.position.set(0.085, 0.2, 0);
      root.add(leftLeg, rightLeg);

      const armGeo = new THREE.CapsuleGeometry(0.052, 0.18, 4, 8);
      const leftArm = new THREE.Mesh(armGeo, bodyMat);
      leftArm.position.set(-0.22, 0.58, 0.05);
      const rightArm = new THREE.Mesh(armGeo, bodyMat);
      rightArm.position.set(0.22, 0.58, 0.05);
      root.add(leftArm, rightArm);

      if (cargo === 'crate') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.22), oakMat);
        box.position.set(0, 0.56, 0.24);
        box.castShadow = true;
        root.add(box);
      } else if (cargo === 'pouch') {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.16), pouchMat);
        pouch.position.set(0, 0.56, 0.22);
        pouch.castShadow = true;
        root.add(pouch);
      }

      scene.add(root);
      return { root, leftLeg, rightLeg, leftArm, rightArm };
    };

    const workers: CapsuleWorker[] = [];
    const registerWorker = (
      variant: 'hardhat' | 'labcoat',
      cargo: 'crate' | 'pouch' | 'none',
      pts: [number, number][],
      speed: number,
      startSeg = 0,
      requiredBay?: ExpandableBayId
    ) => {
      const actor = createCapsuleWorker(variant, cargo);
      const waypoints = pts.map(([x, z]) => new THREE.Vector3(x, 0.07, z));
      actor.root.position.copy(waypoints[0]);
      workers.push({
        group: actor.root,
        leftLeg: actor.leftLeg,
        rightLeg: actor.rightLeg,
        leftArm: actor.leftArm,
        rightArm: actor.rightArm,
        waypoints,
        segIdx: startSeg % waypoints.length,
        segT: 0.25,
        speed,
        bobOffset: workers.length * 1.37,
        requiredBay,
      });
    };

    // Route 1: Qabulxona Front Loading Dock -> Entrance Hall -> Central Corridor -> Kesish #1
    registerWorker(
      'hardhat',
      'crate',
      [
        [0.0, 5.3],
        [0.0, 0.3],
        [-4.1, 0.3],
        [-4.1, -3.2],
        [-4.1, 0.3],
        [0.0, 0.3],
      ],
      1.35,
      0
    );

    // Route 2: Kesish #1 -> Central Corridor -> Omborxona -> Maydalash #1 -> Omborxona
    registerWorker(
      'hardhat',
      'crate',
      [
        [-4.1, -2.9],
        [-4.1, -0.45],
        [0.0, -0.45],
        [0.0, -2.8],
        [0.0, -0.45],
        [4.1, -0.45],
        [4.1, -3.1],
        [4.1, -0.45],
        [0.0, -0.45],
      ],
      1.3,
      3
    );

    // Route 3: White-Coat Chemist walking Omborxona -> Central Corridor -> Laboratoriya #1
    registerWorker(
      'labcoat',
      'pouch',
      [
        [0.0, -2.6],
        [0.0, 0.45],
        [-2.4, 0.45],
        [-2.4, 3.4],
        [-1.7, 3.8],
        [-2.4, 3.4],
        [-2.4, 0.45],
        [0.0, 0.45],
      ],
      1.22,
      2
    );

    // Route 4: Inside Laboratoriya #1 QA/QC bench <-> Spectrometer white-coat assistant
    registerWorker(
      'labcoat',
      'none',
      [
        [-3.05, 3.95],
        [-1.75, 3.95],
        [-2.4, 2.85],
      ],
      0.95,
      0
    );

    // Conditional workers that activate when locked bays are purchased!
    registerWorker(
      'hardhat',
      'crate',
      [
        [-4.9, 3.6],
        [-4.9, 0.4],
        [0.0, 0.4],
        [0.0, -2.6],
        [0.0, 0.4],
        [-4.9, 0.4],
      ],
      1.3,
      0,
      'kesish_2'
    );
    registerWorker(
      'hardhat',
      'pouch',
      [
        [2.4, 3.6],
        [2.4, 0.4],
        [-2.4, 0.4],
        [-2.4, 3.1],
        [-2.4, 0.4],
        [2.4, 0.4],
      ],
      1.3,
      0,
      'maydalash_2'
    );
    registerWorker(
      'labcoat',
      'pouch',
      [
        [0.0, -2.5],
        [0.0, 0.5],
        [4.9, 0.5],
        [4.9, 3.6],
        [4.9, 0.5],
        [0.0, 0.5],
      ],
      1.28,
      0,
      'lab_2'
    );
    registerWorker(
      'hardhat',
      'none',
      [
        [-6.3, 0.0],
        [-3.5, 0.0],
        [3.5, 0.0],
        [-3.5, 0.0],
      ],
      1.25,
      0,
      'tamir_ustaxonasi'
    );

    // --- 7. Front Asphalt Street Haul Trucks Arriving from Konlar -> Qabulxona Dock -> Departing ---
    const truckCabMat = new THREE.MeshStandardMaterial({ color: '#f7b724', roughness: 0.44 });
    const truckGlassMat = new THREE.MeshStandardMaterial({ color: '#84c5ec', roughness: 0.25 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.9 });

    const createDeliveryTruck = (dir: 1 | -1, z: number, startX: number): DeliveryTruck => {
      const g = new THREE.Group();
      g.scale.setScalar(0.68);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.82), darkSteelMat);
      chassis.position.y = 0.25;
      chassis.castShadow = true;
      g.add(chassis);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.34, 0.8), oakMat);
      bed.position.set(-0.3, 0.48, 0);
      bed.castShadow = true;
      g.add(bed);

      const cargoCrate = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.26, 0.58),
        new THREE.MeshStandardMaterial({ color: '#cfa065', roughness: 0.75 })
      );
      cargoCrate.position.set(-0.3, 0.72, 0);
      cargoCrate.castShadow = true;
      g.add(cargoCrate);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.78), truckCabMat);
      cab.position.set(0.56, 0.56, 0);
      cab.castShadow = true;
      g.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.66), truckGlassMat);
      windshield.position.set(0.83, 0.64, 0);
      g.add(windshield);

      const wheels: THREE.Mesh[] = [];
      const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12);
      for (const [wx, wz] of [
        [-0.52, 0.42],
        [-0.52, -0.42],
        [0.52, 0.42],
        [0.52, -0.42],
      ]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.18, wz);
        g.add(w);
        wheels.push(w);
      }

      if (dir === -1) {
        g.rotation.y = Math.PI;
      }
      g.position.set(startX, 0.04, z);
      scene.add(g);

      return {
        group: g,
        wheels,
        cargoCrate,
        x: startX,
        dir,
        z,
        speed: 2.3 + Math.random() * 0.4,
        dockPause: 0,
        unloadedThisTrip: false,
      };
    };

    const roadTrucks: DeliveryTruck[] = [];
    for (let i = 0; i < MAX_VISIBLE_TRUCKS; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneZ = dir === 1 ? 7.62 : 8.78;
      const startX = -10.5 + i * 4.2;
      roadTrucks.push(createDeliveryTruck(dir, laneZ, startX));
    }

    // --- 8. Soft Oven Steam Puffs ---
    const puffGeo = new THREE.SphereGeometry(0.1, 7, 6);
    const puffMatBase = new THREE.MeshStandardMaterial({
      color: '#f5efe6',
      transparent: true,
      opacity: 0.55,
      roughness: 1.0,
    });
    const puffs: PuffParticle[] = [];
    let puffTimer = 0;

    const spawnSteamPuff = (origin: THREE.Vector3) => {
      if (puffs.length > 18) return;
      const m = puffMatBase.clone();
      const mesh = new THREE.Mesh(puffGeo, m);
      mesh.position.copy(origin);
      scene.add(mesh);
      puffs.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.42 + Math.random() * 0.18, (Math.random() - 0.5) * 0.15),
        life: 0,
        maxLife: 1.1,
      });
    };

    // --- 9. Tap / Raycast Room Selection ---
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

    // --- 10. Screen Projection Helper for Floating +$ Popups ---
    const projVec = new THREE.Vector3();
    const projectToScreen = (worldPos: THREE.Vector3) => {
      projVec.copy(worldPos).project(camera);
      return {
        x: Math.round((projVec.x * 0.5 + 0.5) * container.clientWidth),
        y: Math.round((-projVec.y * 0.5 + 0.5) * container.clientHeight),
      };
    };

    const dockPopupWorld = new THREE.Vector3(0.0, 1.1, 6.1);

    // --- 11. Animation & Live Production Loop ---
    let kesishTimer = 1.6;
    let maydalashTimer = 1.9;
    let labTimer = 2.2;
    let fallbackDeliveryTimer = 2.4;

    let lastTime = performance.now();
    let elapsed = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const currState = propsRef.current.state;
      const boostMult = currState.boostRemaining > 0 ? 2.0 : 1.0;

      // 1. Sync Room Unlock States, Floor Plaques, Locked Floor Decals & Selection Border
      INDOOR_ROOMS.forEach((def) => {
        const unlocked = isComplexRoomUnlocked(currState, def.id);
        const fMesh = roomFloorMeshes[def.id];
        if (fMesh) {
          const targetMat = unlocked ? roomUnlockedFloorMats[def.id] : lockedFloorMat;
          if (fMesh.material !== targetMat) {
            fMesh.material = targetMat;
          }
        }
        const plaque = roomUnlockedPlaques[def.id];
        if (plaque) plaque.visible = unlocked;

        const mGroup = roomMachineGroups[def.id];
        if (mGroup) mGroup.visible = unlocked;

        const selFrame = roomSelectionFrames[def.id];
        if (selFrame) {
          selFrame.visible = propsRef.current.selectedRoomId === def.id;
        }

        const lockObj = roomLockedGroups[def.id];
        if (lockObj) {
          lockObj.group.visible = !unlocked;
          if (!unlocked) {
            const info = LOCKED_BAY_CATALOG[def.id];
            const canAfford = info ? currState.cash >= info.cost : false;
            if (canAfford !== lockObj.lastAffordable) {
              lockObj.lastAffordable = canAfford;
              const nextTex = createLockedPriceFloorTexture(lockObj.costText, canAfford);
              disposableTextures.push(nextTex);
              lockObj.decalMat.map = nextTex;
              lockObj.decalMat.needsUpdate = true;
              lockObj.padlockBodyMat.color.set(canAfford ? '#6ee7b7' : '#e2e8f0');
            }
          }
        }
      });

      // 2. Smooth Camera Zoom/Focus When Tapping a Room (or Zoom Back to Symmetrical Overview)
      const selId = propsRef.current.selectedRoomId;
      const drawerUp = propsRef.current.inspectorOpen;
      const focusKey = `${selId ?? 'overview'}:${drawerUp ? 'open' : 'closed'}`;
      if (focusKey !== lastFocusedKey) {
        lastFocusedKey = focusKey;
        if (selId) {
          const def = INDOOR_ROOMS.find((r) => r.id === selId);
          if (def) {
            // Shift target slightly south when drawer is open so focused room sits right in the top half!
            const zShift = drawerUp ? 2.15 : 0.45;
            desiredTarget.set(def.cx * 0.85, 0.2, def.cz + zShift);
            const zoomFactor = drawerUp ? 0.5 : 0.62;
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

      // 3. Animate Miniature Machines
      spinningBlades.forEach((b) => {
        b.rotation.y += dt * 15 * boostMult;
      });
      shakingPlates.forEach((sp) => {
        sp.mesh.position.x = sp.baseX + Math.sin(elapsed * 26 * boostMult + sp.phase) * 0.035;
      });
      spinningRings.forEach((rg) => {
        rg.rotation.y += dt * 7.5 * boostMult;
      });
      scanBeams.forEach((sb) => {
        sb.mesh.position.x = sb.baseX + Math.sin(elapsed * 4.2 * boostMult + sb.phase) * 0.36;
      });

      if (arbitrajRingMesh) {
        arbitrajRingMesh.visible = currState.arbitrationPending;
        if (currState.arbitrationPending) {
          const pulse = 1 + Math.sin(elapsed * 5.2) * 0.1;
          arbitrajRingMesh.scale.set(pulse, pulse, 1);
        }
      }

      puffTimer += dt * boostMult;
      if (puffTimer >= 0.9) {
        puffTimer = 0;
        if (ovenChimneys[0]) spawnSteamPuff(ovenChimneys[0]);
        if (currState.unlockedBays.includes('kesish_2') && ovenChimneys[1]) {
          spawnSteamPuff(ovenChimneys[1]);
        }
      }

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        const f = p.life / p.maxLife;
        if (f >= 1) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          puffs.splice(i, 1);
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(0.5 + f * 0.85);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - f) * 0.5;
      }

      // 4. Animate Cute Capsule Workers Along Central Corridor & Room Doorways
      workers.forEach((w) => {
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

        const ang = Math.atan2(currB.x - currA.x, currB.z - currA.z);
        w.group.rotation.y = ang;

        const stride = elapsed * 11 * boostMult + w.bobOffset;
        w.leftLeg.rotation.x = Math.sin(stride) * 0.48;
        w.rightLeg.rotation.x = -Math.sin(stride) * 0.48;
        w.leftArm.rotation.x = -Math.sin(stride) * 0.32;
        w.rightArm.rotation.x = Math.sin(stride) * 0.32;
        w.group.position.y = 0.07 + Math.abs(Math.sin(stride)) * 0.025;
      });

      // 5. Animate Front Street Haul Trucks Arriving at Qabulxona Dock & Returning to Konlar
      const activeTruckCount = Math.min(MAX_VISIBLE_TRUCKS, Math.max(1, currState.truckCount));
      roadTrucks.forEach((tr, idx) => {
        const visible = idx < activeTruckCount;
        tr.group.visible = visible;
        if (!visible) return;

        if (tr.dockPause > 0) {
          tr.dockPause -= dt * boostMult;
          return;
        }

        // Front lane (dir === 1, closest to Qabulxona dock) briefly stops at X ≈ 0 to drop raw core crates!
        if (tr.dir === 1 && !tr.unloadedThisTrip && Math.abs(tr.x - 0.0) < 0.16) {
          tr.unloadedThisTrip = true;
          tr.dockPause = 0.85;
          tr.cargoCrate.visible = false;
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onKonProduced(pt.x, pt.y);
          propsRef.current.onTruckDelivery();
          fallbackDeliveryTimer = 2.8;
          return;
        }

        tr.x += tr.dir * tr.speed * boostMult * dt;
        if (tr.dir === 1 && tr.x > 11.4) {
          tr.x = -11.4;
          tr.unloadedThisTrip = false;
          tr.cargoCrate.visible = true;
        } else if (tr.dir === -1 && tr.x < -11.4) {
          tr.x = 11.4;
          tr.cargoCrate.visible = false;
        }

        tr.group.position.x = tr.x;
        tr.wheels.forEach((wh) => {
          wh.rotation.z -= dt * 8 * boostMult;
        });
      });

      // Background Konlar supply fallback when extra rigs outpace single truck loop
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
      const clampedX = Math.max(-6.4, Math.min(6.4, controls.target.x));
      const clampedY = Math.max(0.0, Math.min(0.6, controls.target.y));
      const clampedZ = Math.max(-4.6, Math.min(6.8, controls.target.z));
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
      geometries.add(puffGeo);
      materials.add(puffMatBase);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // ZERO floating HTML pill banners! Pure 3D cutaway canvas.
  return <div ref={containerRef} id="complex-canvas-root" className="relative h-full w-full overflow-hidden touch-none" />;
}
