import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isComplexRoomUnlocked, LOCKED_BAY_CATALOG } from '../game/bays';
import { formatMoney, MAX_VISIBLE_TRUCKS } from '../game/state';
import type { ComplexRoomId, ExpandableBayId, GameState, MineType } from '../game/types';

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

interface RoomLayoutDef {
  id: ComplexRoomId;
  cx: number;
  cz: number;
  w: number;
  d: number;
  labelWorld: THREE.Vector3;
  popupWorld: THREE.Vector3;
  unlockedLabel: string;
}

const ROOM_LAYOUTS: RoomLayoutDef[] = [
  // Row 1 — Quarry Edge (Z = -8.0, 4 bays x 3.3 wide)
  {
    id: 'razvedka_ofisi',
    cx: -4.95,
    cz: -8.0,
    w: 3.3,
    d: 3.3,
    labelWorld: new THREE.Vector3(-4.25, 1.85, -7.25),
    popupWorld: new THREE.Vector3(-4.95, 1.5, -8.0),
    unlockedLabel: '🧭 Razvedka',
  },
  {
    id: 'kon_1',
    cx: -1.65,
    cz: -8.0,
    w: 3.3,
    d: 3.3,
    labelWorld: new THREE.Vector3(-1.55, 2.6, -8.6),
    popupWorld: new THREE.Vector3(-1.65, 1.7, -8.0),
    unlockedLabel: 'Kon #1 (Oltin)',
  },
  {
    id: 'kon_mis',
    cx: 1.65,
    cz: -8.0,
    w: 3.3,
    d: 3.3,
    labelWorld: new THREE.Vector3(1.45, 1.8, -7.15),
    popupWorld: new THREE.Vector3(1.65, 1.7, -8.0),
    unlockedLabel: 'Kon #2 (Mis)',
  },
  {
    id: 'kon_temir',
    cx: 4.95,
    cz: -8.0,
    w: 3.3,
    d: 3.3,
    labelWorld: new THREE.Vector3(3.85, 2.6, -8.6),
    popupWorld: new THREE.Vector3(4.95, 1.7, -8.0),
    unlockedLabel: 'Kon #3 (Temir)',
  },

  // Row 2A — Active Core Spine (Z = -3.25, 3 rooms x 4.4 wide)
  {
    id: 'kesish_1',
    cx: -4.4,
    cz: -3.25,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(-4.25, 2.15, -3.35),
    popupWorld: new THREE.Vector3(-4.4, 1.6, -3.25),
    unlockedLabel: 'Kesish #1',
  },
  {
    id: 'ombor_1',
    cx: 0.0,
    cz: -3.25,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(0.0, 2.25, -3.45),
    popupWorld: new THREE.Vector3(0.0, 1.6, -3.25),
    unlockedLabel: 'Omborxona',
  },
  {
    id: 'maydalash_1',
    cx: 4.4,
    cz: -3.25,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(4.15, 2.15, -3.35),
    popupWorld: new THREE.Vector3(4.4, 1.6, -3.25),
    unlockedLabel: 'Maydalash #1',
  },

  // Row 2B — Parallel Expandable Side Bays (Z = +1.4, 3 bays x 4.4 wide)
  {
    id: 'kesish_2',
    cx: -4.4,
    cz: 1.4,
    w: 4.4,
    d: 3.2,
    labelWorld: new THREE.Vector3(-3.95, 1.8, 1.65),
    popupWorld: new THREE.Vector3(-4.4, 1.5, 1.4),
    unlockedLabel: 'Kesish #2',
  },
  {
    id: 'ombor_ext',
    cx: 0.0,
    cz: 1.4,
    w: 4.4,
    d: 3.2,
    labelWorld: new THREE.Vector3(-0.05, 2.42, 0.75),
    popupWorld: new THREE.Vector3(0.0, 1.5, 1.4),
    unlockedLabel: 'Ombor #2',
  },
  {
    id: 'maydalash_2',
    cx: 4.4,
    cz: 1.4,
    w: 4.4,
    d: 3.2,
    labelWorld: new THREE.Vector3(3.85, 1.8, 1.75),
    popupWorld: new THREE.Vector3(4.4, 1.5, 1.4),
    unlockedLabel: 'Maydalash #2',
  },

  // Row 3 — South Front Wing (Z = +4.65, 3 rooms x 4.4 wide)
  {
    id: 'tamir_ustaxonasi',
    cx: -4.4,
    cz: 4.65,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(-3.45, 1.95, 4.75),
    popupWorld: new THREE.Vector3(-4.4, 1.5, 4.65),
    unlockedLabel: 'Ta’mir sexi',
  },
  {
    id: 'lab_1',
    cx: 0.0,
    cz: 4.65,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(0.05, 2.3, 4.25),
    popupWorld: new THREE.Vector3(0.0, 1.6, 4.65),
    unlockedLabel: 'Laboratoriya #1',
  },
  {
    id: 'lab_2',
    cx: 4.4,
    cz: 4.65,
    w: 4.4,
    d: 3.3,
    labelWorld: new THREE.Vector3(3.85, 1.95, 4.75),
    popupWorld: new THREE.Vector3(4.4, 1.6, 4.65),
    unlockedLabel: 'Lab #2',
  },
];

interface HallwayWorker {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  waypoints: THREE.Vector3[];
  segIdx: number;
  segT: number;
  speed: number;
  bobOffset: number;
  requiredBay?: ExpandableBayId;
}

interface RoadTruck {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  x: number;
  dir: 1 | -1;
  z: number;
  speed: number;
}

interface BeltPacket {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  speed: number;
}

interface PuffParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createConcreteTileTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8c8f91';
  ctx.fillRect(0, 0, size, size);

  const count = 8;
  const tile = size / count;
  for (let gx = 0; gx < count; gx++) {
    for (let gy = 0; gy < count; gy++) {
      const s = 137 + ((gx * 7 + gy * 13) % 9) - 4;
      ctx.fillStyle = `rgb(${s + 2}, ${s + 1}, ${s - 1})`;
      ctx.fillRect(gx * tile + 1.5, gy * tile + 1.5, tile - 3, tile - 3);
    }
  }

  ctx.strokeStyle = 'rgba(62, 68, 74, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= count; i++) {
    const p = i * tile;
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
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDesertApronTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c49a6c';
  ctx.fillRect(0, 0, size, size);

  let seed = 5147;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(218, 182, 134, 0.24)' : 'rgba(143, 109, 74, 0.2)';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 20 + rand() * 55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 3600; i++) {
    const a = 0.05 + rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(248, 224, 188, ${a})` : `rgba(104, 74, 48, ${a})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmeraldBeltTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2e8b57';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = '#236d43';
    ctx.fillRect(x, 0, 8, h);
    ctx.fillStyle = '#3ca46a';
    ctx.fillRect(x + 8, 0, 4, h);
  }
  ctx.strokeStyle = 'rgba(212, 250, 226, 0.34)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, 28);
  ctx.lineTo(74, 64);
  ctx.lineTo(46, 100);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMiniWorker(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    overalls: THREE.Material;
    coat: THREE.Material;
    cargo: THREE.Material;
  },
  isLabCoat: boolean,
  waypoints: THREE.Vector3[],
  startT: number,
  requiredBay?: ExpandableBayId
): HallwayWorker {
  const g = new THREE.Group();
  const bodyMat = isLabCoat ? mats.coat : mats.overalls;

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 4, 8), bodyMat);
  torso.position.y = 0.42;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.skin);
  head.position.y = 0.67;
  head.castShadow = true;
  g.add(head);

  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  hat.position.y = 0.71;
  hat.castShadow = true;
  g.add(hat);

  const legGeo = new THREE.CapsuleGeometry(0.048, 0.13, 4, 6);
  const leftLeg = new THREE.Mesh(legGeo, mats.overalls);
  leftLeg.position.set(-0.06, 0.17, 0);
  g.add(leftLeg);
  const rightLeg = new THREE.Mesh(legGeo, mats.overalls);
  rightLeg.position.set(0.06, 0.17, 0);
  g.add(rightLeg);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.2), mats.cargo);
  crate.position.set(0, 0.44, 0.19);
  crate.castShadow = true;
  g.add(crate);

  g.position.copy(waypoints[0]);

  return {
    group: g,
    leftLeg,
    rightLeg,
    waypoints,
    segIdx: 0,
    segT: startT,
    speed: 0.48 + Math.random() * 0.14,
    bobOffset: Math.random() * Math.PI * 2,
    requiredBay,
  };
}

function createHaulTruckMesh(mats: {
  yellow: THREE.Material;
  gunmetal: THREE.Material;
  glass: THREE.Material;
  wheel: THREE.Material;
  oak: THREE.Material;
}): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 1.28), mats.gunmetal);
  chassis.position.y = 0.22;
  chassis.castShadow = true;
  g.add(chassis);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.44), mats.yellow);
  cab.position.set(0, 0.48, 0.38);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.05), mats.glass);
  windshield.position.set(0, 0.54, 0.6);
  g.add(windshield);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.74), mats.yellow);
  bed.position.set(0, 0.45, -0.25);
  bed.castShadow = true;
  g.add(bed);

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.58), mats.oak);
  cargo.position.set(0, 0.64, -0.25);
  cargo.castShadow = true;
  g.add(cargo);

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.11, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.35, 0.38],
    [0.35, 0.38],
    [-0.35, -0.38],
    [0.35, -0.38],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.wheel);
    w.position.set(wx, 0.15, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  return { group: g, wheels };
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
  const containerRef = useRef<HTMLDivElement>(null);
  const badgeRefs = useRef<Record<string, HTMLButtonElement | null>>({});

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

    // --- Renderer Setup (Locked Visual Standard) ---
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // --- Slate Backdrop (#3b434f) ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b434f');
    scene.fog = new THREE.Fog('#3b434f', 78, 140);

    // --- Responsive Isometric Cutaway Camera + Touch Pan & Pinch-Zoom ---
    const camera = new THREE.PerspectiveCamera(
      40,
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
    controls.maxPolarAngle = 1.05;
    controls.minAzimuthAngle = -0.38;
    controls.maxAzimuthAngle = 0.58;
    controls.minDistance = 12;
    controls.maxDistance = 46;
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };

    const overviewTarget = new THREE.Vector3(0.0, 0.2, 0.25);
    const overviewOffset = new THREE.Vector3(2.3, 28.6, 25.8);

    const updateOverviewFraming = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 44;
        overviewOffset.set(2.2, 28.6, 25.8);
        controls.maxDistance = 46;
      } else if (aspect < 1.1) {
        camera.fov = 38;
        overviewOffset.set(2.4, 23.5, 21.5);
        controls.maxDistance = 40;
      } else {
        camera.fov = 35;
        overviewOffset.set(2.4, 21.5, 19.8);
        controls.maxDistance = 38;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    updateOverviewFraming();
    controls.target.copy(overviewTarget);
    camera.position.copy(overviewTarget).add(overviewOffset);
    controls.update();

    // Smooth camera focus state when tapping rooms
    const desiredTarget = overviewTarget.clone();
    const desiredOffset = overviewOffset.clone();
    let cameraEasing = false;
    let lastFocusedKey = '';

    const cancelAutoEase = () => {
      cameraEasing = false;
    };
    controls.addEventListener('start', cancelAutoEase);

    // --- Balanced Warm Sun + Soft Hemisphere Fill Lighting ---
    const ambientLight = new THREE.AmbientLight(0xf3eadb, 0.38);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0x7c7062, 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff3dc, 1.78);
    sunLight.position.set(13, 24, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 62;
    const sd = 13.8;
    sunLight.shadow.camera.left = -sd;
    sunLight.shadow.camera.right = sd;
    sunLight.shadow.camera.top = sd;
    sunLight.shadow.camera.bottom = -sd;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const skyRim = new THREE.DirectionalLight(0x9ed4f5, 0.52);
    skyRim.position.set(-12, 10, -8);
    scene.add(skyRim);

    // --- Procedural Textures & Palette Materials ---
    const concreteTex = createConcreteTileTexture();
    const desertTex = createDesertApronTexture();
    const beltTex = createEmeraldBeltTexture();

    const desertMat = new THREE.MeshStandardMaterial({ map: desertTex, roughness: 0.94, metalness: 0.02 });
    const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86, metalness: 0.03 });
    const labFloorMat = new THREE.MeshStandardMaterial({ color: 0xc8d1d9, roughness: 0.72, metalness: 0.05 });
    const quarryPadMat = new THREE.MeshStandardMaterial({ color: 0xc49a6c, roughness: 0.92 });
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x8f6d4a, roughness: 0.94 });
    const cliffDarkMat = new THREE.MeshStandardMaterial({ color: 0x6b5035, roughness: 0.94 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x696c70, roughness: 0.88 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x767f89, roughness: 0.85 });
    const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.52, metalness: 0.14 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.54, metalness: 0.26 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3d4652, roughness: 0.52, metalness: 0.3 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd5dfe8, roughness: 0.28, metalness: 0.56 });
    const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7, metalness: 0.06 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.12 });
    const safetyDashMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.55 });
    const orangeOvenMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.5, metalness: 0.14 });
    const ovenGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffae34,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb87b3b, roughness: 0.78 });
    const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.48, metalness: 0.16 });
    const redToolMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.48, metalness: 0.18 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.9 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.74 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x87daf5,
      emissive: 0x4db8e6,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.65,
      roughness: 0.15,
    });
    const lockedShadeMat = new THREE.MeshStandardMaterial({
      color: 0x181e26,
      transparent: true,
      opacity: 0.64,
      roughness: 0.95,
    });
    const lockedFloorMat = new THREE.MeshStandardMaterial({ color: 0x353c46, roughness: 0.94 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 });
    const scrubMat = new THREE.MeshStandardMaterial({ color: 0x6c8c53, roughness: 0.92 });

    const workerMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.35 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x2f75c4, roughness: 0.75 }),
      coat: new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.72 }),
      cargo: oakMat,
    };

    // --- 1. Sunlit Desert Outer Plinth & Front Haul Road ---
    const apronW = 15.0;
    const apronD = 21.4;
    const desertSlab = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.68, apronD), [
      cliffMat,
      cliffMat,
      desertMat,
      cliffDarkMat,
      cliffMat,
      cliffMat,
    ]);
    desertSlab.position.set(0, -0.36, 0.1);
    desertSlab.receiveShadow = true;
    scene.add(desertSlab);

    const baseBevel = new THREE.Mesh(
      new THREE.BoxGeometry(apronW + 0.28, 0.18, apronD + 0.28),
      gunmetalMat
    );
    baseBevel.position.set(0, -0.78, 0.1);
    scene.add(baseBevel);

    // Concrete industrial foundation pad under Rows 2 & 3 (X in -6.65..+6.65, Z in -6.3..+6.35)
    const factoryFloor = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.08, 12.65), concreteMat);
    factoryFloor.position.set(0, 0.02, 0.025);
    factoryFloor.receiveShadow = true;
    scene.add(factoryFloor);

    // Quarry sandstone ground pad under Row 1 (Z in -9.65..-6.3)
    const quarryGround = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.1, 3.35), quarryPadMat);
    quarryGround.position.set(0, 0.03, -7.975);
    quarryGround.receiveShadow = true;
    scene.add(quarryGround);

    // Terraced sandstone rock cliffs along the North Quarry Edge (Z = -9.9)
    const cliffBack = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.45, 0.85), cliffMat);
    cliffBack.position.set(0, 0.72, -9.85);
    cliffBack.castShadow = true;
    cliffBack.receiveShadow = true;
    scene.add(cliffBack);
    const cliffPeakL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 0.65), cliffDarkMat);
    cliffPeakL.position.set(-3.1, 1.85, -9.95);
    cliffPeakL.castShadow = true;
    scene.add(cliffPeakL);
    const cliffPeakR = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.8, 0.65), cliffDarkMat);
    cliffPeakR.position.set(3.4, 1.8, -9.95);
    cliffPeakR.castShadow = true;
    scene.add(cliffPeakR);

    // Front Sunlit Asphalt/Gravel Haul Road (Z = +8.55) + Loading Apron (Z = +7.05)
    const loadingApron = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.06, 1.35), concreteMat);
    loadingApron.position.set(0, 0.02, 7.05);
    loadingApron.receiveShadow = true;
    scene.add(loadingApron);

    const frontRoad = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.05, 1.55), roadMat);
    frontRoad.position.set(0, 0.025, 8.65);
    frontRoad.receiveShadow = true;
    scene.add(frontRoad);

    for (let dx = -6.0; dx <= 6.0; dx += 1.5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.1), safetyDashMat);
      dash.position.set(dx, 0.032, 8.65);
      scene.add(dash);
    }

    // Parked Yellow Haul Trucks & Stacked Pallets at Front Loading Dock
    const truckMats = {
      yellow: yellowMat,
      gunmetal: gunmetalMat,
      glass: glassMat,
      wheel: wheelMat,
      oak: oakMat,
    };
    const parkedTruckL = createHaulTruckMesh(truckMats);
    parkedTruckL.group.position.set(-5.15, 0.04, 7.25);
    parkedTruckL.group.rotation.y = 0.25;
    scene.add(parkedTruckL.group);

    const parkedTruckR = createHaulTruckMesh(truckMats);
    parkedTruckR.group.position.set(5.15, 0.04, 7.25);
    parkedTruckR.group.rotation.y = -0.25;
    scene.add(parkedTruckR.group);

    // Safety bollards & desert boulders on perimeter
    for (const bx of [-2.4, -1.3, 1.3, 2.4]) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), yellowMat);
      bol.position.set(bx, 0.25, 6.45);
      bol.castShadow = true;
      scene.add(bol);
    }
    const rockGeo = new THREE.DodecahedronGeometry(0.32, 0);
    for (const [rx, rz] of [
      [-7.0, -9.2],
      [7.0, -9.0],
      [-7.0, 9.9],
      [7.0, 9.9],
    ]) {
      const r = new THREE.Mesh(rockGeo, cliffDarkMat);
      r.position.set(rx, 0.18, rz);
      r.scale.set(1.2, 0.7, 1.0);
      scene.add(r);
    }
    const bushGeo = new THREE.DodecahedronGeometry(0.22, 0);
    for (const [sx, sz] of [
      [-6.9, -3.5],
      [6.9, 1.2],
      [-3.5, 9.95],
      [3.6, 9.95],
    ]) {
      const bush = new THREE.Mesh(bushGeo, scrubMat);
      bush.position.set(sx, 0.14, sz);
      bush.scale.set(1.2, 0.7, 1.2);
      scene.add(bush);
    }

    // --- 2. Cutaway Partition Walls & Doorways (Low-Poly Tycoon Cutaway Wall Height = 1.65) ---
    const wallH = 1.62;
    const wallT = 0.16;
    const addCutawayWall = (
      x: number,
      z: number,
      w: number,
      dLen: number,
      mat: THREE.Material = wallMat
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, dLen), mat);
      m.position.set(x, wallH / 2 + 0.04, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.09, dLen + 0.03), steelMat);
      cap.position.set(x, wallH + 0.08, z);
      scene.add(cap);
    };

    // Outer West & East Factory Perimeter Cutaway Walls
    addCutawayWall(-6.6, 0.025, wallT, 12.65);
    addCutawayWall(6.6, 0.025, wallT, 12.65);

    // North Factory Wall at Z = -6.3 (with open doorways into Quarry Hallway)
    for (const segX of [-5.5, -2.9, 0.0, 2.9, 5.5]) {
      addCutawayWall(segX, -6.3, 1.9, wallT);
    }

    // Quarry Bay Dividers on Row 1 (Z in -9.6..-6.5)
    for (const qx of [-3.3, 0.0, 3.3]) {
      addCutawayWall(qx, -8.1, wallT, 2.8, cliffMat);
    }

    // Row 2A North Wall at Z = -4.9 (with hallway doorways) & South Wall at Z = -1.6
    for (const segX of [-5.7, -3.1, -1.3, 1.3, 3.1, 5.7]) {
      addCutawayWall(segX, -4.9, 1.5, wallT);
      addCutawayWall(segX, -1.6, 1.5, wallT);
    }
    // Vertical partitions between Kesish #1 | Omborxona | Maydalash #1 (with conveyor doorways!)
    for (const px of [-2.2, 2.2]) {
      addCutawayWall(px, -4.25, wallT, 1.15);
      addCutawayWall(px, -2.25, wallT, 1.15);
    }

    // Row 2B North Wall at Z = -0.2 & South Wall at Z = +3.0 (with hallway doorways)
    for (const segX of [-5.7, -3.1, -1.3, 1.3, 3.1, 5.7]) {
      addCutawayWall(segX, -0.2, 1.5, wallT);
      addCutawayWall(segX, 3.0, 1.5, wallT, tealWallMat);
    }
    for (const px of [-2.2, 2.2]) {
      addCutawayWall(px, 0.55, wallT, 1.35);
      addCutawayWall(px, 2.25, wallT, 1.35);
    }

    // Row 3 South Front Cutaway Wall (low sill wall H = 0.72 so front Lab & bays stay wide open!)
    const frontSill = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.62, wallT), tealWallMat);
    frontSill.position.set(0, 0.35, 6.3);
    frontSill.castShadow = true;
    scene.add(frontSill);
    for (const px of [-2.2, 2.2]) {
      addCutawayWall(px, 3.9, wallT, 1.6, tealWallMat);
      addCutawayWall(px, 5.6, wallT, 1.2, tealWallMat);
    }

    // Hallway yellow dashed safety lanes (North Hallway Z = -5.6 & Central Hallway Z = -0.9)
    for (const hz of [-5.6, -0.9]) {
      for (let hx = -5.6; hx <= 5.6; hx += 0.95) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.07), safetyDashMat);
        dash.position.set(hx, 0.068, hz);
        scene.add(dash);
      }
    }

    // --- 3. Connected Emerald Conveyor Network Across All Stages ---
    const addConveyor = (x: number, z: number, w: number, dLen: number) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, dLen + 0.08), steelMat);
      frame.position.set(x, 0.36, z);
      frame.castShadow = true;
      scene.add(frame);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, dLen), beltMat);
      belt.position.set(x, 0.44, z);
      scene.add(belt);
    };
    // Kon #1 -> North Hallway -> Kesish #1
    addConveyor(-3.1, -5.9, 3.3, 0.42);
    addConveyor(-4.5, -5.1, 0.42, 1.9);
    // Kesish #1 -> Central Omborxona
    addConveyor(-2.3, -3.25, 3.8, 0.44);
    // Omborxona <=> Maydalash #1 (two-way parallel emerald conveyors!)
    addConveyor(2.3, -3.65, 3.8, 0.36);
    addConveyor(2.3, -2.85, 3.8, 0.36);
    // Central Omborxona -> Straight South through Central Hallway & Ombor aisle -> Laboratoriya #1
    addConveyor(0.0, 0.75, 0.46, 5.6);

    // --- 4. Room Interiors (Unlocked Active Machines + Expandable Locked Side Bays) ---
    interface DynamicRoomVisual {
      activeGroup: THREE.Group;
      lockedGroup: THREE.Group;
      spinners: THREE.Object3D[];
      plungers: THREE.Object3D[];
    }
    const roomVisuals: Record<string, DynamicRoomVisual> = {};

    const buildLockedCover = (cx: number, cz: number, w: number, dLen: number): THREE.Group => {
      const g = new THREE.Group();
      const darkFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.04, dLen - 0.24), lockedFloorMat);
      darkFloor.position.set(cx, 0.065, cz);
      g.add(darkFloor);

      // Tarp-covered crate silhouettes inside locked room
      const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.85), gunmetalMat);
      crateA.position.set(cx - 0.65, 0.38, cz - 0.2);
      g.add(crateA);
      const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 0.75), gunmetalMat);
      crateB.position.set(cx + 0.65, 0.32, cz + 0.25);
      g.add(crateB);

      // Semi-transparent dark cutaway roof veil
      const shade = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 1.35, dLen - 0.2), lockedShadeMat);
      shade.position.set(cx, 0.78, cz);
      g.add(shade);
      scene.add(g);
      return g;
    };

    // Helper: Build a compact yellow Drill Rig inside a Kon bay
    const populateKonBay = (
      id: ComplexRoomId,
      cx: number,
      cz: number,
      oreColorHex: number,
      alwaysUnlocked: boolean
    ) => {
      const activeGroup = new THREE.Group();
      const spinners: THREE.Object3D[] = [];
      const plungers: THREE.Object3D[] = [];

      // Sparkling ore vein nodules on cliff behind bay
      const veinMat = new THREE.MeshStandardMaterial({
        color: oreColorHex,
        emissive: oreColorHex,
        emissiveIntensity: 0.28,
        roughness: 0.35,
        metalness: 0.4,
      });
      for (const ox of [-0.85, 0.0, 0.85]) {
        const v = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), veinMat);
        v.position.set(cx + ox, 0.72, -9.35);
        activeGroup.add(v);
      }

      // Yellow low-poly drill rig
      const rigBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 1.05), yellowMat);
      rigBase.position.set(cx - 0.35, 0.24, cz - 0.25);
      rigBase.castShadow = true;
      activeGroup.add(rigBase);

      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.05, 0.22), steelMat);
      mast.position.set(cx - 0.35, 1.12, cz + 0.18);
      mast.castShadow = true;
      activeGroup.add(mast);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.32), yellowMat);
      head.position.set(cx - 0.35, 1.45, cz + 0.22);
      activeGroup.add(head);
      plungers.push(head);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.45, 8), stainlessMat);
      rod.position.set(cx - 0.35, 0.82, cz + 0.22);
      activeGroup.add(rod);
      spinners.push(rod);

      // Markirovka logging table & core crates
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.55), oakMat);
      bench.position.set(cx + 0.82, 0.34, cz + 0.42);
      bench.castShadow = true;
      activeGroup.add(bench);

      scene.add(activeGroup);
      const lockedGroup = alwaysUnlocked ? new THREE.Group() : buildLockedCover(cx, cz, 3.3, 3.3);
      roomVisuals[id] = { activeGroup, lockedGroup, spinners, plungers };
    };

    populateKonBay('kon_1', -1.65, -8.0, 0xf5b82e, true);
    populateKonBay('kon_mis', 1.65, -8.0, 0xea7b3c, false);
    populateKonBay('kon_temir', 4.95, -8.0, 0x7da6c7, false);

    // Razvedka Ofisi (Row 1 Left)
    {
      const cx = -4.95;
      const cz = -8.0;
      const activeGroup = new THREE.Group();
      const spinners: THREE.Object3D[] = [];

      const floor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.05, 3.0), concreteMat);
      floor.position.set(cx, 0.07, cz);
      activeGroup.add(floor);

      // Holographic geological map table
      const mapTable = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.62, 1.05), steelMat);
      mapTable.position.set(cx, 0.38, cz + 0.15);
      mapTable.castShadow = true;
      activeGroup.add(mapTable);
      const holoMap = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.08, 0.85),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.9,
        })
      );
      holoMap.position.set(cx, 0.72, cz + 0.15);
      activeGroup.add(holoMap);

      // Spinning rooftop radar dish
      const radarPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8), steelMat);
      radarPole.position.set(cx - 0.95, 0.75, cz - 0.85);
      activeGroup.add(radarPole);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.28, 10), stainlessMat);
      dish.rotation.x = Math.PI * 0.35;
      dish.position.set(cx - 0.95, 1.52, cz - 0.85);
      activeGroup.add(dish);
      spinners.push(dish);

      scene.add(activeGroup);
      const lockedGroup = buildLockedCover(cx, cz, 3.3, 3.3);
      roomVisuals.razvedka_ofisi = { activeGroup, lockedGroup, spinners, plungers: [] };
    }

    // Helper: Populate Kesish Workshop (#1 and #2)
    const populateKesishBay = (id: ComplexRoomId, cx: number, cz: number, alwaysUnlocked: boolean) => {
      const activeGroup = new THREE.Group();
      const spinners: THREE.Object3D[] = [];

      // Oak raw core pallet
      const pallet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.85), oakMat);
      pallet.position.set(cx - 1.45, 0.25, cz + 0.65);
      pallet.castShadow = true;
      activeGroup.add(pallet);

      // Internal emerald belt
      const belt = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.38, 0.52), beltMat);
      belt.position.set(cx + 0.1, 0.25, cz - 0.15);
      activeGroup.add(belt);

      // Yellow Diamond Saw + Spinning Blade
      const sawHood = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.78), yellowMat);
      sawHood.position.set(cx - 0.55, 0.72, cz - 0.15);
      sawHood.castShadow = true;
      activeGroup.add(sawHood);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14), stainlessMat);
      blade.rotation.x = Math.PI / 2;
      blade.position.set(cx - 0.55, 0.72, cz + 0.26);
      activeGroup.add(blade);
      spinners.push(blade);

      // Matte-Orange 105°C Oven + Warm Glow Window
      const oven = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 1.05), orangeOvenMat);
      oven.position.set(cx + 1.05, 0.64, cz - 0.15);
      oven.castShadow = true;
      activeGroup.add(oven);
      const glowSlot = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.08), ovenGlowMat);
      glowSlot.position.set(cx + 1.05, 0.68, cz + 0.38);
      activeGroup.add(glowSlot);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.75, 8), gunmetalMat);
      chimney.position.set(cx + 1.05, 1.52, cz - 0.25);
      activeGroup.add(chimney);

      const ovenLight = new THREE.PointLight(0xff9f2e, 1.6, 4.2, 1.6);
      ovenLight.position.set(cx + 1.05, 0.9, cz + 0.75);
      activeGroup.add(ovenLight);

      scene.add(activeGroup);
      const lockedGroup = alwaysUnlocked ? new THREE.Group() : buildLockedCover(cx, cz, 4.4, 3.2);
      roomVisuals[id] = { activeGroup, lockedGroup, spinners, plungers: [] };
    };
    populateKesishBay('kesish_1', -4.4, -3.25, true);
    populateKesishBay('kesish_2', -4.4, 1.4, false);

    // Populate Central Omborxona (#1) & Ombor Kengaytma (#2)
    let arbitrajRingMesh: THREE.Mesh | null = null;
    {
      const cx = 0.0;
      const cz = -3.25;
      const activeGroup = new THREE.Group();

      // Two large cobalt-and-oak racks (1/2 Kern & Dublikat)
      for (const rx of [-1.25, 1.25]) {
        const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 0.72), cobaltMat);
        rackFrame.position.set(cx + rx, 0.78, cz - 0.92);
        rackFrame.castShadow = true;
        activeGroup.add(rackFrame);
        for (const sy of [0.38, 0.82, 1.24]) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.76), oakMat);
          shelf.position.set(cx + rx, sy, cz - 0.92);
          activeGroup.add(shelf);
          const tray = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 0.55), rockMat);
          tray.position.set(cx + rx, sy + 0.14, cz - 0.92);
          activeGroup.add(tray);
        }
      }

      // Central Arbitraj Inspection Table + Pulsing Amber Ring
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.78), oakMat);
      desk.position.set(cx, 0.35, cz + 0.55);
      desk.castShadow = true;
      activeGroup.add(desk);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xffcf40,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
      });
      arbitrajRingMesh = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 8, 28), ringMat);
      arbitrajRingMesh.rotation.x = Math.PI / 2;
      arbitrajRingMesh.position.set(cx, 0.09, cz + 0.55);
      activeGroup.add(arbitrajRingMesh);

      scene.add(activeGroup);
      roomVisuals.ombor_1 = { activeGroup, lockedGroup: new THREE.Group(), spinners: [], plungers: [] };
    }

    // Ombor Kengaytma (Row 2B Center — racks flank the central Lab conveyor)
    {
      const cx = 0.0;
      const cz = 1.4;
      const activeGroup = new THREE.Group();
      for (const rx of [-1.3, 1.3]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.38, 1.95), cobaltMat);
        rack.position.set(cx + rx, 0.74, cz);
        rack.castShadow = true;
        activeGroup.add(rack);
        const oakTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 2.0), oakMat);
        oakTop.position.set(cx + rx, 1.44, cz);
        activeGroup.add(oakTop);
      }
      scene.add(activeGroup);
      const lockedGroup = buildLockedCover(cx, cz, 4.4, 3.2);
      roomVisuals.ombor_ext = { activeGroup, lockedGroup, spinners: [], plungers: [] };
    }

    // Helper: Populate Maydalash Workshop (#1 and #2)
    const populateMaydalashBay = (id: ComplexRoomId, cx: number, cz: number, alwaysUnlocked: boolean) => {
      const activeGroup = new THREE.Group();
      const spinners: THREE.Object3D[] = [];

      const belt = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.36, 0.48), beltMat);
      belt.position.set(cx, 0.24, cz - 0.15);
      activeGroup.add(belt);

      // Stage 5: Dark-Steel & Yellow Jaw Crusher (2-3 mm)
      const crusherBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.82, 0.88), gunmetalMat);
      crusherBase.position.set(cx - 1.15, 0.48, cz - 0.15);
      crusherBase.castShadow = true;
      activeGroup.add(crusherBase);
      const hopper = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.38, 0.94), yellowMat);
      hopper.position.set(cx - 1.15, 1.05, cz - 0.15);
      hopper.castShadow = true;
      activeGroup.add(hopper);

      // Stage 6: Stainless Riffle Splitter (Bo'lgich)
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.86, 0.72), stainlessMat);
      splitter.position.set(cx, 0.56, cz - 0.15);
      splitter.castShadow = true;
      activeGroup.add(splitter);

      // Stage 7: Round Teal & Steel Ring Pulverizer (0.074 mm)
      const pulvDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.98, 16), tealWallMat);
      pulvDrum.position.set(cx + 1.2, 0.55, cz - 0.15);
      pulvDrum.castShadow = true;
      activeGroup.add(pulvDrum);
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.16), yellowMat);
      rotor.position.set(cx + 1.2, 1.12, cz - 0.15);
      activeGroup.add(rotor);
      spinners.push(rotor);

      scene.add(activeGroup);
      const lockedGroup = alwaysUnlocked ? new THREE.Group() : buildLockedCover(cx, cz, 4.4, 3.2);
      roomVisuals[id] = { activeGroup, lockedGroup, spinners, plungers: [] };
    };
    populateMaydalashBay('maydalash_1', 4.4, -3.25, true);
    populateMaydalashBay('maydalash_2', 4.4, 1.4, false);

    // Ta'mir Ustaxonasi (Row 3 Left)
    {
      const cx = -4.4;
      const cz = 4.65;
      const activeGroup = new THREE.Group();
      const spinners: THREE.Object3D[] = [];

      // Red mechanic tool chests & yellow hoist diagnostic bench
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 0.62), redToolMat);
      cabinet.position.set(cx - 0.85, 0.58, cz - 0.88);
      cabinet.castShadow = true;
      activeGroup.add(cabinet);

      const workTable = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 0.92), steelMat);
      workTable.position.set(cx + 0.55, 0.37, cz + 0.25);
      workTable.castShadow = true;
      activeGroup.add(workTable);

      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10), yellowMat);
      gear.position.set(cx + 0.55, 0.82, cz + 0.25);
      activeGroup.add(gear);
      spinners.push(gear);

      scene.add(activeGroup);
      const lockedGroup = buildLockedCover(cx, cz, 4.4, 3.3);
      roomVisuals.tamir_ustaxonasi = { activeGroup, lockedGroup, spinners, plungers: [] };
    }

    // Helper: Populate Bright Modern Laboratoriya (#1 and #2)
    const laserBeams: THREE.Mesh[] = [];
    const populateLabBay = (id: ComplexRoomId, cx: number, cz: number, alwaysUnlocked: boolean) => {
      const activeGroup = new THREE.Group();

      // Bright slate-white tiled lab floor
      const lFloor = new THREE.Mesh(new THREE.BoxGeometry(4.12, 0.05, 3.05), labFloorMat);
      lFloor.position.set(cx, 0.068, cz);
      lFloor.receiveShadow = true;
      activeGroup.add(lFloor);

      // Stage 8: QA/QC Bench + Glowing Control Vials (Standart, Blank, Dublikat)
      const qBench = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 0.88), tealWallMat);
      qBench.position.set(cx - 1.0, 0.4, cz - 0.15);
      qBench.castShadow = true;
      activeGroup.add(qBench);
      const qTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.94), stainlessMat);
      qTop.position.set(cx - 1.0, 0.78, cz - 0.15);
      activeGroup.add(qTop);

      const vialColors = [0xffcf40, 0xd8f8ff, 0x3b82f6];
      vialColors.forEach((hex, idx) => {
        const vial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.24, 8),
          new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.95 })
        );
        vial.position.set(cx - 1.26 + idx * 0.26, 0.94, cz - 0.15);
        activeGroup.add(vial);
      });

      // Stage 9: Kimyoviy Tahlil Spectrometer + Sweeping Cyan Laser Beam
      const spec = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.18, 1.05), gunmetalMat);
      spec.position.set(cx + 1.0, 0.65, cz - 0.15);
      spec.castShadow = true;
      activeGroup.add(spec);
      const specTeal = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.08), tealWallMat);
      specTeal.position.set(cx + 1.0, 1.12, cz - 0.15);
      activeGroup.add(specTeal);

      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.68, 0.62),
        new THREE.MeshBasicMaterial({ color: 0x38f9e4, transparent: true, opacity: 0.8 })
      );
      beam.position.set(cx + 1.0, 0.85, cz + 0.18);
      beam.userData.baseX = cx + 1.0;
      activeGroup.add(beam);
      laserBeams.push(beam);

      const labLight = new THREE.PointLight(0x38f9e4, 1.35, 3.8, 1.6);
      labLight.position.set(cx + 1.0, 1.2, cz + 0.55);
      activeGroup.add(labLight);

      scene.add(activeGroup);
      const lockedGroup = alwaysUnlocked ? new THREE.Group() : buildLockedCover(cx, cz, 4.4, 3.3);
      roomVisuals[id] = { activeGroup, lockedGroup, spinners: [], plungers: [] };
    };
    populateLabBay('lab_1', 0.0, 4.65, true);
    populateLabBay('lab_2', 4.4, 4.65, false);

    // --- 5. Selected Room Highlight Frame on Floor ---
    const selectionFrame = new THREE.Group();
    const selMat = new THREE.MeshBasicMaterial({ color: 0xffdf5d });
    const selBarN = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.12), selMat);
    const selBarS = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.12), selMat);
    const selBarW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 1), selMat);
    const selBarE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 1), selMat);
    selectionFrame.add(selBarN, selBarS, selBarW, selBarE);
    selectionFrame.visible = false;
    scene.add(selectionFrame);

    // --- 6. Clickable Raycast Hit Volumes for All 13 Rooms & Bays ---
    const hitEntries: { mesh: THREE.Mesh; roomId: ComplexRoomId }[] = [];
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    ROOM_LAYOUTS.forEach((def) => {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(def.w - 0.15, 1.9, def.d - 0.15), hitMat);
      hit.position.set(def.cx, 0.95, def.cz);
      scene.add(hit);
      hitEntries.push({ mesh: hit, roomId: def.id });
    });

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const elapsed = performance.now() - downTime;
      if (dist > 9 || elapsed > 450) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        hitEntries.map((h) => h.mesh),
        false
      );
      if (hits.length > 0) {
        const entry = hitEntries.find((h) => h.mesh === hits[0].object);
        if (entry) {
          propsRef.current.onSelectRoom(entry.roomId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // --- 7. Animated Hallway Workers, Conveyor Packets & Front Road Haul Trucks ---
    const workers: HallwayWorker[] = [
      // North Quarry -> Kesish #1 courier
      createMiniWorker(
        workerMats,
        false,
        [
          new THREE.Vector3(-1.65, 0.06, -6.7),
          new THREE.Vector3(-1.65, 0.06, -5.6),
          new THREE.Vector3(-4.4, 0.06, -5.6),
          new THREE.Vector3(-4.4, 0.06, -4.3),
          new THREE.Vector3(-4.4, 0.06, -5.6),
          new THREE.Vector3(-1.65, 0.06, -5.6),
        ],
        0.1
      ),
      // Central Hallway West <-> Center (Kesish <-> Ombor)
      createMiniWorker(
        workerMats,
        false,
        [
          new THREE.Vector3(-4.5, 0.06, -0.9),
          new THREE.Vector3(-0.35, 0.06, -0.9),
          new THREE.Vector3(-0.35, 0.06, -2.2),
          new THREE.Vector3(-0.35, 0.06, -0.9),
        ],
        0.45
      ),
      // Central Hallway East <-> Center (Maydalash <-> Ombor)
      createMiniWorker(
        workerMats,
        false,
        [
          new THREE.Vector3(4.5, 0.06, -0.9),
          new THREE.Vector3(0.45, 0.06, -0.9),
          new THREE.Vector3(0.45, 0.06, -2.2),
          new THREE.Vector3(0.45, 0.06, -0.9),
        ],
        0.72
      ),
      // Lab white-coat courier (Ombor South hallway <-> Lab #1)
      createMiniWorker(
        workerMats,
        true,
        [
          new THREE.Vector3(-0.55, 0.06, -0.9),
          new THREE.Vector3(-0.55, 0.06, 3.65),
          new THREE.Vector3(0.45, 0.06, 4.15),
          new THREE.Vector3(-0.55, 0.06, 3.65),
        ],
        0.28
      ),
      // Extra worker activated when Kesish #2 unlocked
      createMiniWorker(
        workerMats,
        false,
        [
          new THREE.Vector3(-5.5, 0.06, 1.85),
          new THREE.Vector3(-3.2, 0.06, 1.85),
          new THREE.Vector3(-3.2, 0.06, -0.9),
          new THREE.Vector3(-5.5, 0.06, -0.9),
        ],
        0.3,
        'kesish_2'
      ),
      // Extra worker activated when Maydalash #2 unlocked
      createMiniWorker(
        workerMats,
        false,
        [
          new THREE.Vector3(5.5, 0.06, 1.85),
          new THREE.Vector3(3.2, 0.06, 1.85),
          new THREE.Vector3(3.2, 0.06, -0.9),
          new THREE.Vector3(5.5, 0.06, -0.9),
        ],
        0.6,
        'maydalash_2'
      ),
      // Extra white-coat analyst when Lab #2 unlocked
      createMiniWorker(
        workerMats,
        true,
        [
          new THREE.Vector3(3.3, 0.06, 4.95),
          new THREE.Vector3(5.4, 0.06, 4.95),
          new THREE.Vector3(4.4, 0.06, 3.4),
        ],
        0.2,
        'lab_2'
      ),
    ];
    workers.forEach((w) => scene.add(w.group));

    // Moving Packets on Emerald Conveyors
    const packetGeo = new THREE.BoxGeometry(0.24, 0.14, 0.22);
    const packets: BeltPacket[] = [
      {
        mesh: new THREE.Mesh(packetGeo, rockMat),
        start: new THREE.Vector3(-1.6, 0.54, -5.9),
        end: new THREE.Vector3(-4.5, 0.54, -5.9),
        t: 0.1,
        speed: 0.42,
      },
      {
        mesh: new THREE.Mesh(packetGeo, oakMat),
        start: new THREE.Vector3(-3.8, 0.54, -3.25),
        end: new THREE.Vector3(-0.6, 0.54, -3.25),
        t: 0.35,
        speed: 0.46,
      },
      {
        mesh: new THREE.Mesh(packetGeo, oakMat),
        start: new THREE.Vector3(0.6, 0.54, -3.65),
        end: new THREE.Vector3(3.9, 0.54, -3.65),
        t: 0.6,
        speed: 0.46,
      },
      {
        mesh: new THREE.Mesh(packetGeo, pouchMat),
        start: new THREE.Vector3(3.9, 0.54, -2.85),
        end: new THREE.Vector3(0.6, 0.54, -2.85),
        t: 0.2,
        speed: 0.48,
      },
      {
        mesh: new THREE.Mesh(packetGeo, pouchMat),
        start: new THREE.Vector3(0.0, 0.54, -1.8),
        end: new THREE.Vector3(0.0, 0.54, 3.45),
        t: 0.5,
        speed: 0.38,
      },
    ];
    packets.forEach((p) => scene.add(p.mesh));

    // Driving Yellow Haul Trucks along Front Sunlit Road (Z = +8.65)
    const roadTrucks: RoadTruck[] = [];
    const syncRoadTrucks = (targetCount: number) => {
      const clamped = Math.max(1, Math.min(MAX_VISIBLE_TRUCKS, targetCount));
      while (roadTrucks.length < clamped) {
        const idx = roadTrucks.length;
        const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
        const z = dir === 1 ? 8.95 : 8.35;
        const x = -6.5 + ((idx * 3.8) % 12);
        const built = createHaulTruckMesh(truckMats);
        built.group.position.set(x, 0.05, z);
        built.group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        scene.add(built.group);
        roadTrucks.push({
          group: built.group,
          wheels: built.wheels,
          x,
          dir,
          z,
          speed: 2.1 + (idx % 3) * 0.3,
        });
      }
    };
    syncRoadTrucks(propsRef.current.state.truckCount);

    // Steam & Dust Puffs
    const puffs: PuffParticle[] = [];
    const puffGeo = new THREE.IcosahedronGeometry(0.14, 0);
    const puffMatBase = new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      transparent: true,
      opacity: 0.68,
      roughness: 1,
    });
    const spawnPuff = (x: number, y: number, z: number, colorHex: number) => {
      const mat = puffMatBase.clone();
      mat.color.setHex(colorHex);
      const m = new THREE.Mesh(puffGeo, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(0.45);
      scene.add(m);
      puffs.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.72 + Math.random() * 0.25, (Math.random() - 0.5) * 0.2),
        life: 0,
        maxLife: 1.35,
      });
    };

    // Screen Projection helper
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number; visible: boolean } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
        visible: tempVec.z < 1,
      };
    };

    const getPopupScreen = (roomId: ComplexRoomId): { x: number; y: number } => {
      const def = ROOM_LAYOUTS.find((r) => r.id === roomId);
      if (!def) return { x: container.clientWidth * 0.5, y: container.clientHeight * 0.45 };
      const pt = projectToScreen(def.popupWorld);
      return { x: pt.x, y: pt.y };
    };

    // --- Main 60fps Animation & Live Production Loop ---
    let prevTime = performance.now();
    let puffAcc = 0;
    let konTimer = 1.6;
    let kesishTimer = 2.4;
    let maydalashTimer = 3.1;
    let labTimer = 3.8;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        state: currState,
        selectedRoomId: selId,
        inspectorOpen: drawerOpen,
      } = propsRef.current;

      const boostMult = currState.boostRemaining > 0 ? 2.0 : 1.0;

      // 1. Update Room Lock/Unlock Visibility & Selection Highlight Frame
      ROOM_LAYOUTS.forEach((def) => {
        const vis = roomVisuals[def.id];
        if (!vis) return;
        const unlocked = isComplexRoomUnlocked(currState, def.id);
        vis.activeGroup.visible = unlocked;
        vis.lockedGroup.visible = !unlocked;

        if (unlocked) {
          vis.spinners.forEach((sp) => {
            if (def.id.startsWith('kesish')) {
              sp.rotation.z -= dt * 8.5 * boostMult;
            } else {
              sp.rotation.y += dt * 7.5 * boostMult;
            }
          });
          vis.plungers.forEach((pl, idx) => {
            pl.position.y = 1.32 + (0.5 + 0.5 * Math.sin(now * 0.005 * boostMult + idx)) * 0.42;
          });
        }
      });

      // Selection Frame & Smooth Camera Focus Ease
      const focusKey = `${selId ?? 'none'}-${drawerOpen ? 'open' : 'closed'}`;
      if (focusKey !== lastFocusedKey) {
        lastFocusedKey = focusKey;
        if (selId) {
          const def = ROOM_LAYOUTS.find((r) => r.id === selId);
          if (def) {
            selectionFrame.visible = true;
            selectionFrame.position.set(def.cx, 0.1, def.cz);
            selBarN.scale.x = def.w - 0.18;
            selBarN.position.set(0, 0, -(def.d - 0.18) / 2);
            selBarS.scale.x = def.w - 0.18;
            selBarS.position.set(0, 0, (def.d - 0.18) / 2);
            selBarW.scale.z = def.d - 0.18;
            selBarW.position.set(-(def.w - 0.18) / 2, 0, 0);
            selBarE.scale.z = def.d - 0.18;
            selBarE.position.set((def.w - 0.18) / 2, 0, 0);

            // Offset target south (+Z) when slide-up drawer is open so the room frames cleanly above the drawer!
            const zShift = drawerOpen ? 2.4 : 0.6;
            desiredTarget.set(
              Math.max(-4.5, Math.min(4.5, def.cx * 0.75)),
              0.25,
              Math.max(-7.2, Math.min(5.8, def.cz + zShift))
            );
            desiredOffset.copy(overviewOffset).multiplyScalar(0.68);
            cameraEasing = true;
          }
        } else {
          selectionFrame.visible = false;
          desiredTarget.copy(overviewTarget);
          desiredOffset.copy(overviewOffset);
          cameraEasing = true;
        }
      }

      if (cameraEasing) {
        const currentOffset = tempVec.copy(camera.position).sub(controls.target);
        controls.target.lerp(desiredTarget, Math.min(1, dt * 5.2));
        currentOffset.lerp(desiredOffset, Math.min(1, dt * 4.8));
        camera.position.copy(controls.target).add(currentOffset);
        if (
          controls.target.distanceTo(desiredTarget) < 0.04 &&
          currentOffset.distanceTo(desiredOffset) < 0.08
        ) {
          cameraEasing = false;
        }
      }

      // 2. Scroll Emerald Belts & Move Packets
      beltTex.offset.x -= dt * 0.75 * boostMult;
      packets.forEach((pk) => {
        pk.t = (pk.t + dt * pk.speed * boostMult) % 1;
        pk.mesh.position.lerpVectors(pk.start, pk.end, pk.t);
      });

      // 3. Sweep Lab Laser Beams & Pulse Ombor Arbitraj Ring
      laserBeams.forEach((bm, idx) => {
        const baseX = (bm.userData.baseX as number) ?? 1.0;
        bm.position.x = baseX + Math.sin(now * 0.005 * boostMult + idx) * 0.42;
      });
      if (arbitrajRingMesh) {
        arbitrajRingMesh.visible = currState.arbitrationPending;
        if (currState.arbitrationPending) {
          const s = 0.94 + (0.5 + 0.5 * Math.sin(now * 0.006)) * 0.14;
          arbitrajRingMesh.scale.set(s, s, 1);
        }
      }

      // 4. Animate Hallway Workers
      workers.forEach((w) => {
        if (w.requiredBay && !currState.unlockedBays.includes(w.requiredBay)) {
          w.group.visible = false;
          return;
        }
        w.group.visible = true;
        const a = w.waypoints[w.segIdx];
        const b = w.waypoints[(w.segIdx + 1) % w.waypoints.length];
        w.segT += dt * w.speed * boostMult;
        if (w.segT >= 1) {
          w.segT = 0;
          w.segIdx = (w.segIdx + 1) % w.waypoints.length;
        }
        w.group.position.lerpVectors(a, b, w.segT);
        w.group.lookAt(b.x, w.group.position.y, b.z);
        const sw = Math.sin(now * 0.012 * boostMult + w.bobOffset) * 0.45;
        w.leftLeg.rotation.x = sw;
        w.rightLeg.rotation.x = -sw;
      });

      // 5. Drive Yellow Haul Trucks Along Front Road
      syncRoadTrucks(currState.truckCount);
      roadTrucks.forEach((tr) => {
        tr.x += tr.dir * dt * tr.speed * boostMult;
        if (tr.dir === 1 && tr.x > 7.2) {
          tr.x = -7.2;
          propsRef.current.onTruckDelivery();
        } else if (tr.dir === -1 && tr.x < -7.2) {
          tr.x = 7.2;
          propsRef.current.onTruckDelivery();
        }
        tr.group.position.x = tr.x;
        tr.wheels.forEach((wh) => {
          wh.rotation.x += dt * 6.0 * boostMult;
        });
      });

      // 6. Periodic Oven Steam, Drill Dust & Pulverizer Powder Puffs
      puffAcc += dt * boostMult;
      if (puffAcc >= 0.72) {
        puffAcc = 0;
        spawnPuff(-3.35, 1.92, -3.5, 0xf3f6f9); // Kesish #1 oven steam
        spawnPuff(-2.0, 0.35, -7.8, 0xe2c79c); // Kon #1 drill dust
        spawnPuff(5.6, 1.2, -3.4, 0xedf2ee); // Maydalash #1 powder puff
        if (currState.unlockedBays.includes('kesish_2')) {
          spawnPuff(-3.35, 1.92, 1.15, 0xf3f6f9);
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
        p.mesh.scale.setScalar(0.45 + f * 0.95);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - f) * 0.62;
      }

      // 7. Live Unified Majmua Production Timers (with unlockedBays multipliers!)
      const konSpeed =
        (0.28 + (currState.rigCount - 1) * 0.08) *
        (1 + (currState.unlockedMines.length - 1) * 0.3) *
        boostMult;
      konTimer -= dt * konSpeed;
      if (konTimer <= 0) {
        konTimer = 1.65;
        const pt = getPopupScreen('kon_1');
        propsRef.current.onKonProduced(pt.x, pt.y);
      }

      const kesishBayMult = currState.unlockedBays.includes('kesish_2') ? 1.8 : 1.0;
      const kesishSpeed =
        (0.26 + (currState.upgrades.saw - 1) * 0.05 + (currState.upgrades.oven - 1) * 0.05) *
        kesishBayMult *
        boostMult;
      kesishTimer -= dt * kesishSpeed;
      if (kesishTimer <= 0) {
        kesishTimer = 1.8;
        const roomPick: ComplexRoomId =
          currState.unlockedBays.includes('kesish_2') && Math.random() < 0.45
            ? 'kesish_2'
            : 'kesish_1';
        const pt = getPopupScreen(roomPick);
        propsRef.current.onKesishProduced(pt.x, pt.y);
      }

      const mayBayMult = currState.unlockedBays.includes('maydalash_2') ? 1.8 : 1.0;
      const maySpeed =
        (0.24 + (currState.upgrades.crusher - 1) * 0.05 + (currState.upgrades.pulverizer - 1) * 0.06) *
        mayBayMult *
        boostMult;
      maydalashTimer -= dt * maySpeed;
      if (maydalashTimer <= 0) {
        maydalashTimer = 1.9;
        const roomPick: ComplexRoomId =
          currState.unlockedBays.includes('maydalash_2') && Math.random() < 0.45
            ? 'maydalash_2'
            : 'maydalash_1';
        const pt = getPopupScreen(roomPick);
        propsRef.current.onMaydalashProduced(pt.x, pt.y);
      }

      const labBayMult = currState.unlockedBays.includes('lab_2') ? 1.85 : 1.0;
      const labSpeed =
        (0.22 + (currState.qaqcLevel - 1) * 0.05 + (currState.analyzerLevel - 1) * 0.06) *
        labBayMult *
        boostMult;
      labTimer -= dt * labSpeed;
      if (labTimer <= 0) {
        labTimer = 2.1;
        const roomPick: ComplexRoomId =
          currState.unlockedBays.includes('lab_2') && Math.random() < 0.45 ? 'lab_2' : 'lab_1';
        const pt = getPopupScreen(roomPick);
        propsRef.current.onLabProduced(pt.x, pt.y);
      }

      // 8. Clamp Pan Bounds Cleanly Inside Complex
      controls.update();
      const clampedX = Math.max(-5.8, Math.min(5.8, controls.target.x));
      const clampedY = Math.max(0.0, Math.min(0.8, controls.target.y));
      const clampedZ = Math.max(-8.2, Math.min(6.8, controls.target.z));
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

      // 9. Project Floating Room & Locked Bay Badges
      ROOM_LAYOUTS.forEach((def) => {
        const el = badgeRefs.current[def.id];
        if (!el) return;
        const pt = projectToScreen(def.labelWorld);
        if (!pt.visible) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0) translate(-50%, -100%)`;
      });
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

      concreteTex.dispose();
      desertTex.dispose();
      beltTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {ROOM_LAYOUTS.map((def) => {
        const unlocked = isComplexRoomUnlocked(state, def.id);
        const isSelected = selectedRoomId === def.id;
        const lockedMeta = !unlocked ? LOCKED_BAY_CATALOG[def.id] : null;
        const canAfford = lockedMeta ? state.cash >= lockedMeta.cost : false;
        const isOmborArbitraj = def.id === 'ombor_1' && state.arbitrationPending;

        let activeLabel = def.unlockedLabel;
        if (def.id === 'kon_1') {
          const mineTag: Record<MineType, string> = {
            oltin: 'Kon #1 · Au',
            mis: 'Kon #1 · Cu',
            temir: 'Kon #1 · Fe',
          };
          activeLabel = mineTag[state.activeMine];
        } else if (isOmborArbitraj) {
          activeLabel = 'Ombor ⚖';
        }

        return (
          <button
            key={def.id}
            id={`complex-badge-${def.id}`}
            ref={(el) => {
              badgeRefs.current[def.id] = el;
            }}
            type="button"
            onClick={() => onSelectRoom(def.id)}
            className={`pointer-events-auto fixed left-0 top-0 z-10 flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9.5px] font-bold tracking-tight shadow-lg backdrop-blur-md transition active:scale-95 sm:px-2.5 sm:text-[11px] ${
              unlocked
                ? isSelected
                  ? 'border-2 border-amber-200 bg-amber-600/92 text-white shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                  : isOmborArbitraj
                    ? 'border border-amber-300 bg-amber-700/88 text-amber-50 shadow-[0_0_12px_rgba(245,184,46,0.55)]'
                    : 'border border-amber-300/60 bg-[#1a1510]/86 text-amber-100 hover:border-amber-200'
                : canAfford
                  ? 'border border-emerald-300/85 bg-[#11221d]/90 text-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.35)]'
                  : 'border border-slate-400/45 bg-[#151a21]/88 text-slate-200/90'
            }`}
            style={{ willChange: 'transform' }}
          >
            {!unlocked && (
              <svg
                viewBox="0 0 24 24"
                className="h-2.5 w-2.5 shrink-0 text-white sm:h-3 sm:w-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              >
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            )}
            <span>{unlocked ? activeLabel : lockedMeta?.shortLabel}</span>
            {!unlocked && lockedMeta && (
              <span className="font-mono-num text-[8.5px] font-extrabold text-amber-300 sm:text-[10px]">
                {formatMoney(lockedMeta.cost)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
