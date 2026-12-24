import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MAX_VISIBLE_RIGS, MAX_VISIBLE_TRUCKS } from '../game/state';
import type { ExplorationState, StageId } from '../game/types';

export interface XaritaSceneProps {
  rigCount: number;
  truckCount: number;
  pendingLogistics: number;
  boostActive: boolean;
  arbitrationPending: boolean;
  explorationState: ExplorationState;
  onEnterRoom: (stage: StageId) => void;
  onOpenRazvedka: () => void;
  onTruckDelivery: () => void;
}

interface HaulTruckActor {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  cargo: THREE.Mesh;
  route: THREE.Vector3[];
  segIdx: number;
  segT: number;
  speed: number;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createDesertMapTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8a275';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(222, 186, 138, 0.24)' : 'rgba(154, 118, 80, 0.2)';
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 22 + rand() * 58, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4500; i++) {
    const a = 0.05 + rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(248, 226, 190, ${a})` : `rgba(110, 82, 54, ${a})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHaulTruckActor(
  mats: {
    yellow: THREE.Material;
    gunmetal: THREE.Material;
    glass: THREE.Material;
    wheel: THREE.Material;
    oak: THREE.Material;
  },
  route: THREE.Vector3[],
  startSeg: number,
  startT: number
): HaulTruckActor {
  const g = new THREE.Group();

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 1.18), mats.gunmetal);
  chassis.position.set(0, 0.22, 0);
  chassis.castShadow = true;
  g.add(chassis);

  // Yellow cab (+Z front)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.42), mats.yellow);
  cab.position.set(0, 0.48, 0.34);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.05), mats.glass);
  windshield.position.set(0, 0.53, 0.55);
  g.add(windshield);

  // Yellow dump bed (-Z rear)
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.68), mats.yellow);
  bed.position.set(0, 0.45, -0.24);
  bed.castShadow = true;
  g.add(bed);

  // Core crate cargo inside bed
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.52), mats.oak);
  cargo.position.set(0, 0.62, -0.24);
  cargo.castShadow = true;
  g.add(cargo);

  // 4 rotating tires
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.11, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.33, 0.34],
    [0.33, 0.34],
    [-0.33, -0.34],
    [0.33, -0.34],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.wheel);
    w.position.set(wx, 0.145, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  g.position.copy(route[startSeg]);

  return {
    group: g,
    wheels,
    cargo,
    route,
    segIdx: startSeg,
    segT: startT,
    speed: 0.45 + Math.random() * 0.1,
  };
}

export function XaritaScene({
  rigCount,
  truckCount,
  pendingLogistics,
  boostActive,
  arbitrationPending,
  explorationState,
  onEnterRoom,
  onOpenRazvedka,
  onTruckDelivery,
}: XaritaSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const konLabelRef = useRef<HTMLButtonElement>(null);
  const razvedkaLabelRef = useRef<HTMLButtonElement>(null);
  const kesishLabelRef = useRef<HTMLButtonElement>(null);
  const omborLabelRef = useRef<HTMLButtonElement>(null);
  const maydalashLabelRef = useRef<HTMLButtonElement>(null);
  const labLabelRef = useRef<HTMLButtonElement>(null);

  const propsRef = useRef({
    rigCount,
    truckCount,
    pendingLogistics,
    boostActive,
    arbitrationPending,
    explorationState,
    onEnterRoom,
    onOpenRazvedka,
    onTruckDelivery,
  });
  propsRef.current = {
    rigCount,
    truckCount,
    pendingLogistics,
    boostActive,
    arbitrationPending,
    explorationState,
    onEnterRoom,
    onOpenRazvedka,
    onTruckDelivery,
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
    scene.fog = new THREE.Fog('#9fd3f2', 64, 130);

    // --- Responsive Camera & Controls ---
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
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.08;
    controls.minAzimuthAngle = -0.35;
    controls.maxAzimuthAngle = 1.25;
    controls.minDistance = 16;
    controls.maxDistance = 62;
    controls.target.set(0.0, 0.5, 0.2);

    const applyResponsiveCamera = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 44;
        camera.position.set(22.5, 25.0, 29.8);
        controls.maxDistance = 60;
      } else if (aspect < 1.1) {
        camera.fov = 38;
        camera.position.set(17.5, 19.0, 22.8);
        controls.maxDistance = 48;
      } else {
        camera.fov = 35;
        camera.position.set(16.8, 18.2, 22.0);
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
    const hemiLight = new THREE.HemisphereLight(0xd9f1ff, 0xa88055, 0.8);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff2d2, 1.88);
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

    // --- Shared Materials ---
    const desertTex = createDesertMapTexture();
    const groundMat = new THREE.MeshStandardMaterial({ map: desertTex, roughness: 0.94, metalness: 0.02 });
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x99744f, roughness: 0.94 });
    const cliffDarkMat = new THREE.MeshStandardMaterial({ color: 0x73563a, roughness: 0.94 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x78746d, roughness: 0.9 });
    const roadLineMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.6 });
    const conveyorMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.68 });
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c6651, roughness: 0.86 });
    const taupeMat = new THREE.MeshStandardMaterial({ color: 0x76808a, roughness: 0.84 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.54, metalness: 0.25 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.52, metalness: 0.3 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.14 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.5 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb87b3b, roughness: 0.78 });
    const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.5, metalness: 0.16 });
    const tealMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.48, metalness: 0.18 });
    const labWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6edf4, roughness: 0.72 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8be4f6,
      emissive: 0x4cc9e6,
      emissiveIntensity: 0.38,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.9 });
    const flagRedMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.45,
    });
    const scrubMat = new THREE.MeshStandardMaterial({ color: 0x6f8f56, roughness: 0.92 });

    // --- 1. Desert Complex Island Slab ---
    const mapW = 15.6;
    const mapD = 14.4;
    const terrain = new THREE.Mesh(new THREE.BoxGeometry(mapW, 0.85, mapD), [
      cliffMat,
      cliffMat,
      groundMat,
      cliffDarkMat,
      cliffMat,
      cliffMat,
    ]);
    terrain.position.set(0, -0.425, 0);
    terrain.receiveShadow = true;
    scene.add(terrain);

    const terrainLip = new THREE.Mesh(
      new THREE.BoxGeometry(mapW + 0.25, 0.22, mapD + 0.25),
      cliffDarkMat
    );
    terrainLip.position.set(0, -0.95, 0);
    scene.add(terrainLip);

    // Desert scrub & sandstone rocks around perimeter
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    for (const [rx, rz, sc] of [
      [-6.5, -5.5, 1.3],
      [-6.6, 4.6, 1.1],
      [6.4, 4.4, 1.2],
      [6.6, -2.5, 0.9],
      [-4.2, 5.4, 0.85],
    ]) {
      const r = new THREE.Mesh(rockGeo, cliffDarkMat);
      r.position.set(rx, 0.22 * sc, rz);
      r.scale.set(sc * 1.2, sc * 0.7, sc);
      r.castShadow = true;
      scene.add(r);
    }
    const bushGeo = new THREE.DodecahedronGeometry(0.28, 0);
    for (const [bx, bz] of [
      [-6.2, 2.8],
      [6.1, 2.9],
      [-3.5, 4.5],
      [3.8, 4.6],
      [2.1, -5.6],
    ]) {
      const bush = new THREE.Mesh(bushGeo, scrubMat);
      bush.position.set(bx, 0.16, bz);
      bush.scale.set(1.2, 0.7, 1.2);
      scene.add(bush);
    }

    // --- 2. Connected Road Network & Conveyors ---
    const addRoad = (x: number, z: number, w: number, dLen: number) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, dLen), roadMat);
      road.position.set(x, 0.02, z);
      road.receiveShadow = true;
      scene.add(road);
    };
    // Haul road: Kon (-1.6,-4.4) -> Kesish (-4.6,0) -> Foreground Haul Loop (z = +2.35) -> Maydalash (4.6,0)
    addRoad(-4.6, -2.2, 1.15, 4.6); // Kon-West down to Kesish
    addRoad(-3.1, -4.4, 3.6, 1.15); // Kon top connector
    addRoad(0.0, 0.0, 9.6, 1.15); // Main East-West spine (Kesish - Ombor - Maydalash)
    addRoad(-4.6, 1.3, 1.1, 2.5); // Kesish front exit down to foreground haul road
    addRoad(4.6, 1.3, 1.1, 2.5); // Maydalash front exit down to foreground haul road
    addRoad(0.0, 2.35, 10.3, 1.1); // Visible foreground desert haul road (Kesish <-> Ombor <-> Maydalash)
    addRoad(0.0, 2.4, 1.2, 4.2); // North-South path under glass bridge to Lab

    // Road center yellow dash accents on visible foreground road
    for (const rx of [-3.4, -2.0, 2.0, 3.4]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.1), roadLineMat);
      dash.position.set(rx, 0.026, 2.35);
      scene.add(dash);
    }

    // Elevated emerald conveyor connecting Kesish -> Ombor & two-way Ombor <-> Maydalash
    const addBridgeConveyor = (x: number, z: number, len: number) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.36), conveyorMat);
      c.position.set(x, 0.65, z);
      c.castShadow = true;
      scene.add(c);
    };
    addBridgeConveyor(-2.35, -0.78, 2.5);
    addBridgeConveyor(2.35, -0.78, 2.5);
    addBridgeConveyor(2.35, 0.78, 2.5);

    // Enclosed glass & teal transfer bridge connecting Ombor -> Lab (South)
    const glassBridge = new THREE.Group();
    glassBridge.position.set(0, 0.72, 2.35);
    const bridgeFloor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 3.2), steelMat);
    bridgeFloor.castShadow = true;
    glassBridge.add(bridgeFloor);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.76, 3.1), glassMat);
    bridgeGlass.position.y = 0.44;
    glassBridge.add(bridgeGlass);
    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 3.2), tealMat);
    bridgeRoof.position.y = 0.86;
    bridgeRoof.castShadow = true;
    glassBridge.add(bridgeRoof);
    scene.add(glassBridge);

    // --- Raycast Clickable Hit Volumes ---
    const clickTargets: { mesh: THREE.Object3D; action: () => void }[] = [];
    const registerHitBox = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      dLen: number,
      action: () => void
    ) => {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, dLen),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(x, y, z);
      scene.add(hit);
      clickTargets.push({ mesh: hit, action });
    };

    // --- 3. BUILDING 1 (Top): Konlar Quarry Ridge + Mini Drill Rigs ---
    const konGroup = new THREE.Group();
    konGroup.position.set(-1.6, 0, -4.5);
    const mBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.9, 2.7), cliffMat);
    mBase.position.set(0, 0.45, -0.35);
    mBase.castShadow = true;
    mBase.receiveShadow = true;
    konGroup.add(mBase);
    const mPeak = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.5), cliffDarkMat);
    mPeak.position.set(-0.4, 1.35, -0.8);
    mPeak.castShadow = true;
    konGroup.add(mPeak);

    // Up to 4 visible mini yellow drill rigs on the quarry ridge
    const miniRigMasts: THREE.Group[] = [];
    const rigOffsets: [number, number][] = [
      [-1.55, 0.15],
      [-0.45, 0.25],
      [0.65, 0.18],
      [1.7, 0.22],
    ];
    rigOffsets.forEach(([ox, oz]) => {
      const rg = new THREE.Group();
      rg.position.set(ox, 0.9, oz);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.55), yellowMat);
      body.position.y = 0.17;
      body.castShadow = true;
      rg.add(body);
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), steelMat);
      mast.position.set(0, 0.82, 0.18);
      mast.castShadow = true;
      rg.add(mast);
      const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), yellowMat);
      bit.position.set(0, 0.48, 0.22);
      rg.add(bit);
      rg.visible = false;
      konGroup.add(rg);
      miniRigMasts.push(rg);
    });
    scene.add(konGroup);
    registerHitBox(-1.6, 1.3, -4.5, 5.2, 2.8, 3.0, () => propsRef.current.onEnterRoom('kon'));

    // --- 4. TOP-RIGHT: Clickable Flagged `Razvedka` Survey Zone ---
    const razGroup = new THREE.Group();
    razGroup.position.set(4.5, 0, -4.35);

    const razPad = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.2, 16), cliffMat);
    razPad.position.y = 0.1;
    razPad.receiveShadow = true;
    razGroup.add(razPad);

    // Survey tent + radar dish + animated flag
    const tent = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.95, 4), labWhiteMat);
    tent.position.set(-0.55, 0.65, -0.2);
    tent.rotation.y = Math.PI / 4;
    tent.castShadow = true;
    razGroup.add(tent);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), steelMat);
    pole.position.set(0.55, 1.15, 0.15);
    pole.castShadow = true;
    razGroup.add(pole);
    const surveyFlag = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.06), flagRedMat);
    surveyFlag.position.set(0.95, 1.98, 0.15);
    surveyFlag.castShadow = true;
    razGroup.add(surveyFlag);

    const radarRingMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.78,
    });
    const radarRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 8, 32), radarRingMat);
    radarRing.rotation.x = Math.PI / 2;
    radarRing.position.y = 0.24;
    razGroup.add(radarRing);
    scene.add(razGroup);
    registerHitBox(4.5, 1.2, -4.35, 3.6, 2.6, 3.6, () => propsRef.current.onOpenRazvedka());

    // --- 5. BUILDING 2 (Middle-Left): Kesish (Brick & Orange Oven + Chimney Steam) ---
    const kesGroup = new THREE.Group();
    kesGroup.position.set(-4.65, 0, 0.0);
    const kMain = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 2.4), brickMat);
    kMain.position.y = 0.775;
    kMain.castShadow = true;
    kMain.receiveShadow = true;
    kesGroup.add(kMain);
    const kRoof = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.18, 2.55), steelMat);
    kRoof.position.y = 1.62;
    kRoof.castShadow = true;
    kesGroup.add(kRoof);
    // Orange 105°C drying oven annex + chimney
    const kOven = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.1, 1.15), orangeMat);
    kOven.position.set(0.95, 0.55, 0.75);
    kOven.castShadow = true;
    kesGroup.add(kOven);
    const kChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.35, 10), gunmetalMat);
    kChimney.position.set(0.95, 1.68, 0.75);
    kChimney.castShadow = true;
    kesGroup.add(kChimney);
    scene.add(kesGroup);
    registerHitBox(-4.65, 1.1, 0.0, 3.2, 2.4, 3.0, () => propsRef.current.onEnterRoom('kesish'));

    // --- 6. BUILDING 3 (Center Hub): Ombor (Large Oak & Steel Warehouse) ---
    const ombGroup = new THREE.Group();
    ombGroup.position.set(0.0, 0, 0.0);
    const oBody = new THREE.Mesh(new THREE.BoxGeometry(3.15, 1.85, 2.75), oakMat);
    oBody.position.y = 0.925;
    oBody.castShadow = true;
    oBody.receiveShadow = true;
    ombGroup.add(oBody);
    const oRoof = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.24, 2.98), cobaltMat);
    oRoof.position.y = 1.96;
    oRoof.castShadow = true;
    ombGroup.add(oRoof);
    const oSteelTrim = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.22, 2.86), steelMat);
    oSteelTrim.position.y = 0.11;
    ombGroup.add(oSteelTrim);

    // Glowing amber Arbitraj rooftop beacon
    const arbBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xffcf40,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    const arbBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), arbBeaconMat);
    arbBeacon.position.set(0, 2.34, 0);
    ombGroup.add(arbBeacon);
    scene.add(ombGroup);
    registerHitBox(0.0, 1.2, 0.0, 3.4, 2.6, 3.1, () => propsRef.current.onEnterRoom('ombor'));

    // --- 7. BUILDING 4 (Middle-Right): Maydalash (Crusher & Teal Pulverizer Silo) ---
    const mayGroup = new THREE.Group();
    mayGroup.position.set(4.65, 0, 0.0);
    const myBody = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.55, 2.35), taupeMat);
    myBody.position.y = 0.775;
    myBody.castShadow = true;
    myBody.receiveShadow = true;
    mayGroup.add(myBody);
    const myRoof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 2.5), steelMat);
    myRoof.position.y = 1.62;
    myRoof.castShadow = true;
    mayGroup.add(myRoof);
    const myHopper = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.9), yellowMat);
    myHopper.position.set(-0.45, 1.92, -0.3);
    myHopper.castShadow = true;
    mayGroup.add(myHopper);
    const mySilo = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 1.95, 14), tealMat);
    mySilo.position.set(0.75, 0.975, 0.65);
    mySilo.castShadow = true;
    mayGroup.add(mySilo);
    scene.add(mayGroup);
    registerHitBox(4.65, 1.1, 0.0, 3.2, 2.5, 3.0, () => propsRef.current.onEnterRoom('maydalash'));

    // --- 8. BUILDING 5 (South): Lab (Modern White & Teal Laboratory) ---
    const labGroup = new THREE.Group();
    labGroup.position.set(0.0, 0, 4.75);
    const lBody = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.55, 2.25), labWhiteMat);
    lBody.position.y = 0.775;
    lBody.castShadow = true;
    lBody.receiveShadow = true;
    labGroup.add(lBody);
    const lTealStripe = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.42, 2.32), tealMat);
    lTealStripe.position.y = 0.24;
    labGroup.add(lTealStripe);
    const lWindowBand = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.52, 2.3), glassMat);
    lWindowBand.position.y = 1.05;
    labGroup.add(lWindowBand);
    const lRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 2.4), steelMat);
    lRoof.position.y = 1.62;
    lRoof.castShadow = true;
    labGroup.add(lRoof);
    scene.add(labGroup);
    registerHitBox(0.0, 1.0, 4.75, 3.5, 2.2, 2.6, () => propsRef.current.onEnterRoom('lab'));

    // --- 9. Live Yellow Logistics Haul Trucks (`Yuk mashinalari`) ---
    const routeMain: THREE.Vector3[] = [
      new THREE.Vector3(-1.8, 0, -4.4),
      new THREE.Vector3(-4.6, 0, -4.4),
      new THREE.Vector3(-4.6, 0, 2.35),
      new THREE.Vector3(0.0, 0, 2.35),
      new THREE.Vector3(4.6, 0, 2.35),
      new THREE.Vector3(4.6, 0, 0.0),
      new THREE.Vector3(4.6, 0, 2.35),
      new THREE.Vector3(-4.6, 0, 2.35),
    ];

    const trucks: HaulTruckActor[] = [];
    const syncTrucks = () => {
      const target = Math.max(1, Math.min(MAX_VISIBLE_TRUCKS, propsRef.current.truckCount));
      while (trucks.length < target) {
        const idx = trucks.length;
        const startSeg = (idx * 2 + 2) % routeMain.length;
        const truck = createHaulTruckActor(
          {
            yellow: yellowMat,
            gunmetal: gunmetalMat,
            glass: glassMat,
            wheel: wheelMat,
            oak: oakMat,
          },
          routeMain,
          startSeg,
          (idx * 0.37 + 0.25) % 1
        );
        trucks.push(truck);
        scene.add(truck.group);
      }
    };
    syncTrucks();

    // --- Steam Puffs from Kesish Oven Chimney ---
    const puffs: SteamPuff[] = [];
    const puffGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const puffBaseMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fa,
      transparent: true,
      opacity: 0.72,
      roughness: 1,
    });
    const spawnSteam = () => {
      const m = new THREE.Mesh(puffGeo, puffBaseMat.clone());
      m.position.set(-3.7, 2.45, 0.75);
      m.scale.setScalar(0.5);
      scene.add(m);
      puffs.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.8 + Math.random() * 0.3, -0.15),
        life: 0,
        maxLife: 1.7 + Math.random() * 0.5,
      });
    };

    // --- Raycast Building Tap Handler ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const meshes = clickTargets.map((t) => t.mesh);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const matched = clickTargets.find((t) => t.mesh === hits[0].object);
        matched?.action();
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // --- Projected Clickable Label Anchors (Zero Overlap on 390x844) ---
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const konWorld = new THREE.Vector3(-1.9, 2.75, -4.6);
    const razWorld = new THREE.Vector3(3.85, 2.6, -4.35);
    const kesWorld = new THREE.Vector3(-4.95, 2.35, 0.2);
    const ombWorld = new THREE.Vector3(-0.15, 2.65, -0.35);
    const mayWorld = new THREE.Vector3(5.05, 2.35, 0.25);
    const labWorld = new THREE.Vector3(0.0, 2.1, 5.1);

    // --- Main Animation Loop ---
    let prevTime = performance.now();
    let steamAcc = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        rigCount: rCount,
        boostActive: boosted,
        arbitrationPending: arbReady,
        explorationState: exp,
      } = propsRef.current;

      const globalMult = boosted ? 2.0 : 1.0;

      // Sync visible mini rigs on Kon ridge & trucks on desert roads
      const visRigs = Math.max(1, Math.min(MAX_VISIBLE_RIGS, rCount));
      miniRigMasts.forEach((rg, idx) => {
        rg.visible = idx < visRigs;
        if (rg.visible) {
          rg.children[2].position.y = 0.45 + Math.sin(now * 0.008 * globalMult + idx) * 0.14;
        }
      });
      syncTrucks();

      // Flutter Razvedka survey flag & pulse radar ring
      surveyFlag.rotation.y = Math.sin(now * 0.009) * 0.24;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
      radarRing.scale.set(0.95 + pulse * 0.1, 0.95 + pulse * 0.1, 1);
      if (exp.status === 'discovered') {
        radarRingMat.color.setHex(0xffcf40);
        radarRingMat.emissive.setHex(0xf59e0b);
        radarRingMat.emissiveIntensity = 1.4 + pulse * 0.8;
      } else {
        radarRingMat.color.setHex(0x34d399);
        radarRingMat.emissive.setHex(0x10b981);
        radarRingMat.emissiveIntensity = 0.85 + pulse * 0.5;
      }

      // Pulse Ombor Arbitraj rooftop beacon
      arbBeacon.visible = arbReady;
      if (arbReady) {
        arbBeacon.scale.setScalar(0.9 + pulse * 0.25);
      }

      // Drive Yellow Logistics Haul Trucks
      for (let i = 0; i < trucks.length; i++) {
        const tr = trucks[i];
        const a = tr.route[tr.segIdx];
        const b = tr.route[(tr.segIdx + 1) % tr.route.length];
        tr.segT += dt * tr.speed * globalMult;
        if (tr.segT >= 1) {
          tr.segT = 0;
          tr.segIdx = (tr.segIdx + 1) % tr.route.length;
          if (tr.segIdx === 3 || tr.segIdx === 5) {
            propsRef.current.onTruckDelivery();
          }
        }
        tr.group.position.lerpVectors(a, b, tr.segT);
        tr.group.lookAt(b.x, 0, b.z);
        tr.wheels.forEach((w) => (w.rotation.x += dt * 5.2 * globalMult));
      }

      // Kesish chimney steam puffs
      steamAcc += dt * globalMult;
      if (steamAcc >= 0.55) {
        steamAcc = 0;
        spawnSteam();
      }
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
        p.mesh.scale.setScalar(0.5 + frac * 1.1);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.65;
      }

      controls.update();
      renderer.render(scene, camera);

      const place = (el: HTMLElement | null, world: THREE.Vector3) => {
        if (!el) return;
        const p = projectToScreen(world);
        el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      };
      place(konLabelRef.current, konWorld);
      place(razvedkaLabelRef.current, razWorld);
      place(kesishLabelRef.current, kesWorld);
      place(omborLabelRef.current, ombWorld);
      place(maydalashLabelRef.current, mayWorld);
      place(labLabelRef.current, labWorld);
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
      materials.add(puffBaseMat);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      desertTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Logistics Queue Bottleneck Alert Pill (only shown cleanly if queue grows high) */}
      {pendingLogistics >= 10 && (
        <div className="pointer-events-none fixed inset-x-0 top-[104px] z-20 flex justify-center px-3 sm:top-[116px]">
          <div
            id="xarita-logistics-alert"
            className="hud-glass font-mono-num rounded-full border border-orange-300/70 px-3 py-0.5 text-[10.5px] font-bold text-orange-200"
          >
            🚛 Yuk navbati: {pendingLogistics} · Qo‘shimcha yuk mashinasi oling
          </div>
        </div>
      )}

      {/* Clickable 3D Building & Survey Zone Badges */}
      <button
        ref={konLabelRef}
        id="map-badge-kon"
        type="button"
        onClick={() => onEnterRoom('kon')}
        className="pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full border border-yellow-300/70 bg-[#221a0f]/88 px-2.5 py-0.5 text-[10.5px] font-bold text-yellow-100 shadow-lg backdrop-blur-md transition hover:scale-105"
        style={{ willChange: 'transform' }}
      >
        Konlar
      </button>

      <button
        ref={razvedkaLabelRef}
        id="map-badge-razvedka"
        type="button"
        onClick={onOpenRazvedka}
        className={`pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-bold shadow-lg backdrop-blur-md transition hover:scale-105 ${
          explorationState.status === 'discovered'
            ? 'border border-amber-200 bg-amber-600/92 text-amber-50'
            : 'border border-emerald-300/75 bg-[#0e2620]/88 text-emerald-100'
        }`}
        style={{ willChange: 'transform' }}
      >
        {explorationState.status === 'surveying'
          ? `⚑ Razvedka ${Math.ceil(explorationState.remainingSeconds)}s`
          : explorationState.status === 'discovered'
            ? '⚑ Topildi!'
            : '⚑ Razvedka'}
      </button>

      <button
        ref={kesishLabelRef}
        id="map-badge-kesish"
        type="button"
        onClick={() => onEnterRoom('kesish')}
        className="pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full border border-orange-300/65 bg-[#24160e]/88 px-2.5 py-0.5 text-[10.5px] font-bold text-orange-100 shadow-lg backdrop-blur-md transition hover:scale-105"
        style={{ willChange: 'transform' }}
      >
        Kesish
      </button>

      <button
        ref={omborLabelRef}
        id="map-badge-ombor"
        type="button"
        onClick={() => onEnterRoom('ombor')}
        className="pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full border border-sky-300/75 bg-[#121e2b]/90 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-100 shadow-lg backdrop-blur-md transition hover:scale-105"
        style={{ willChange: 'transform' }}
      >
        {arbitrationPending ? 'Ombor ⚖' : 'Ombor'}
      </button>

      <button
        ref={maydalashLabelRef}
        id="map-badge-maydalash"
        type="button"
        onClick={() => onEnterRoom('maydalash')}
        className="pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full border border-teal-300/70 bg-[#0e2123]/88 px-2.5 py-0.5 text-[10.5px] font-bold text-teal-100 shadow-lg backdrop-blur-md transition hover:scale-105"
        style={{ willChange: 'transform' }}
      >
        Maydalash
      </button>

      <button
        ref={labLabelRef}
        id="map-badge-lab"
        type="button"
        onClick={() => onEnterRoom('lab')}
        className="pointer-events-auto fixed left-0 top-0 z-10 cursor-pointer whitespace-nowrap rounded-full border border-emerald-300/75 bg-[#0e2420]/90 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-100 shadow-lg backdrop-blur-md transition hover:scale-105"
        style={{ willChange: 'transform' }}
      >
        Lab
      </button>
    </div>
  );
}
