import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface MaydalashSceneProps {
  crusherLevel: number;
  pulverizerLevel: number;
  workerCount: number;
  boostActive: boolean;
  driedQueue: number;
  duplicateCount: number;
  onConsumeDried: () => void;
  onDuplicateStored: () => void;
  onPouchDelivered: (screenX: number, screenY: number) => void;
  onCrusherCrunch?: () => void;
  onRiffleSplit?: () => void;
}

interface WorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedTray: THREE.Group;
  phase: 'toPallet' | 'waiting' | 'picking' | 'toConveyor' | 'placing';
  t: number;
  speed: number;
  bobOffset: number;
  palletPos: THREE.Vector3;
  dropPos: THREE.Vector3;
}

interface DriedInputEntity {
  mesh: THREE.Group;
  x: number;
}

interface CrushedTrayEntity {
  mesh: THREE.Group;
  x: number;
  stage: 'toSplitter' | 'toPulverizer' | 'insidePulverizer' | 'exitingPouch';
  timer: number;
}

interface DuplicateTrayEntity {
  mesh: THREE.Group;
  z: number;
}

interface WaitingPouchEntity {
  mesh: THREE.Group;
  pos: THREE.Vector3;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  kind: 'chip' | 'powder';
}

function createConcreteTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8c8f91';
  ctx.fillRect(0, 0, size, size);

  const tileCount = 4;
  const tile = size / tileCount;
  for (let gx = 0; gx < tileCount; gx++) {
    for (let gy = 0; gy < tileCount; gy++) {
      const shade = 136 + ((gx * 7 + gy * 13) % 9) - 4;
      const warm = shade + 2;
      ctx.fillStyle = `rgb(${warm}, ${shade + 1}, ${shade - 1})`;
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
    }
  }

  let seed = 7321;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const alpha = 0.03 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(245,242,235,${alpha})` : `rgba(52,58,64,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(54, 60, 66, 0.58)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tileCount; i++) {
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
  tex.repeat.set(3, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBeltTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2e8b57';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = '#246f45';
    ctx.fillRect(x, 0, 8, h);
    ctx.fillStyle = '#38a166';
    ctx.fillRect(x + 8, 0, 4, h);
  }

  ctx.strokeStyle = 'rgba(204, 245, 218, 0.28)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, 28);
  ctx.lineTo(74, 64);
  ctx.lineTo(46, 100);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#2b323a';
  for (let i = -size; i < size * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 16 - size, size);
    ctx.lineTo(i - size, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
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
  const y = 0.012;

  const addLineX = (z: number) => {
    const count = Math.max(2, Math.floor((width + gap) / (dashLen + gap)));
    const step = width / count;
    const geo = new THREE.BoxGeometry(Math.min(dashLen, step * 0.65), 0.014, thickness);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(-width / 2 + step * (i + 0.5), y, z);
      m.receiveShadow = true;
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
      m.receiveShadow = true;
      group.add(m);
    }
  };

  addLineX(-depth / 2);
  addLineX(depth / 2);
  addLineZ(-width / 2);
  addLineZ(width / 2);
  return group;
}

function createPallet(woodMat: THREE.Material, darkWoodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const slatGeo = new THREE.BoxGeometry(1.45, 0.055, 0.16);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(slatGeo, woodMat);
    slat.position.set(0, 0.145, i * 0.22);
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }
  const runnerGeo = new THREE.BoxGeometry(0.12, 0.115, 1.05);
  for (const x of [-0.58, 0, 0.58]) {
    const runner = new THREE.Mesh(runnerGeo, darkWoodMat);
    runner.position.set(x, 0.06, 0);
    runner.castShadow = true;
    runner.receiveShadow = true;
    g.add(runner);
  }
  return g;
}

function createDriedCoreSampleMesh(
  crateMat: THREE.Material,
  rockMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.34), crateMat);
  tray.position.y = 0.05;
  tray.castShadow = true;
  tray.receiveShadow = true;
  g.add(tray);

  // Two dried half-core chunks sitting inside the wooden sample tray
  const chunkGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.36, 8);
  for (const oz of [-0.075, 0.075]) {
    const c = new THREE.Mesh(chunkGeo, rockMat);
    c.rotation.z = Math.PI / 2;
    c.position.set(0, 0.13, oz);
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

function createCrushedGravelTrayMesh(
  steelPanMat: THREE.Material,
  chipMat: THREE.Material,
  accentMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.36), steelPanMat);
  pan.position.y = 0.045;
  pan.castShadow = true;
  pan.receiveShadow = true;
  g.add(pan);

  // Low-poly mound of 2-3 mm crushed granite chips
  const chipGeo = new THREE.DodecahedronGeometry(0.068, 0);
  const offsets: [number, number, number][] = [
    [-0.1, 0.11, -0.07],
    [0.02, 0.13, -0.04],
    [0.11, 0.11, -0.06],
    [-0.08, 0.11, 0.07],
    [0.06, 0.12, 0.06],
    [0.0, 0.15, 0.01],
  ];
  for (const [ox, oy, oz] of offsets) {
    const chip = new THREE.Mesh(chipGeo, chipMat);
    chip.position.set(ox, oy, oz);
    chip.rotation.set(ox * 9, oy * 7, oz * 11);
    chip.castShadow = true;
    g.add(chip);
  }

  if (accentMat) {
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), accentMat);
    tag.position.set(0, 0.06, 0.19);
    g.add(tag);
  }
  return g;
}

function createSealedPouchMesh(
  pouchPaperMat: THREE.Material,
  tealBandMat: THREE.Material,
  labelDotMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  // Kraft-foil sealed 0.074 mm analytical pulp envelope
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.28), pouchPaperMat);
  body.position.y = 0.065;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Teal heat-seal crimp strip
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.04, 0.055), tealBandMat);
  seal.position.set(0, 0.135, -0.095);
  g.add(seal);

  // Sample ID barcode/amber label dot
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.09), labelDotMat);
  dot.position.set(0.03, 0.135, 0.04);
  g.add(dot);
  return g;
}

function createMaskedWorkerActor(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    mask: THREE.Material;
    overalls: THREE.Material;
    shirt: THREE.Material;
    boots: THREE.Material;
    crate: THREE.Material;
    rock: THREE.Material;
  },
  palletPos: THREE.Vector3,
  dropPos: THREE.Vector3,
  initialPhaseT: number
): WorkerActor {
  const group = new THREE.Group();

  // Blue overalls torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.24, 6, 10), mats.overalls);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  // Shirt shoulders
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), mats.shirt);
  shoulders.position.y = 0.67;
  shoulders.castShadow = true;
  group.add(shoulders);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

  // Crisp white dust respirator mask across lower face (+Z forward)
  const maskCup = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.088, 0.095), mats.mask);
  maskCup.position.set(0, 0.865, 0.105);
  maskCup.castShadow = true;
  group.add(maskCup);

  const maskStrap = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.024, 0.12), mats.mask);
  maskStrap.position.set(0, 0.875, 0.035);
  group.add(maskStrap);

  // Yellow safety hardhat
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  dome.position.y = 0.94;
  dome.castShadow = true;
  group.add(dome);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.032, 12), mats.helmet);
  brim.position.set(0, 0.935, 0.025);
  brim.castShadow = true;
  group.add(brim);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.18, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.overalls);
  leftLeg.position.set(-0.085, 0.24, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.overalls);
  rightLeg.position.set(0.085, 0.24, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Boots
  const bootGeo = new THREE.BoxGeometry(0.11, 0.08, 0.17);
  const lBoot = new THREE.Mesh(bootGeo, mats.boots);
  lBoot.position.set(0, -0.14, 0.03);
  leftLeg.add(lBoot);
  const rBoot = new THREE.Mesh(bootGeo, mats.boots);
  rBoot.position.set(0, -0.14, 0.03);
  rightLeg.add(rBoot);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.052, 0.2, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, mats.shirt);
  leftArm.position.set(-0.22, 0.62, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, mats.shirt);
  rightArm.position.set(0.22, 0.62, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  // Carried dried sample tray
  const carriedTray = createDriedCoreSampleMesh(mats.crate, mats.rock);
  carriedTray.position.set(0, 0.56, 0.29);
  carriedTray.scale.setScalar(0.88);
  carriedTray.visible = false;
  group.add(carriedTray);

  group.position.copy(palletPos).lerp(dropPos, initialPhaseT);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    carriedTray,
    phase: initialPhaseT > 0.5 ? 'toConveyor' : 'toPallet',
    t: initialPhaseT,
    speed: 1.4 + Math.random() * 0.24,
    bobOffset: Math.random() * Math.PI * 2,
    palletPos: palletPos.clone(),
    dropPos: dropPos.clone(),
  };
}

function createOmborgaCart(
  tealMat: THREE.Material,
  yellowMat: THREE.Material,
  steelMat: THREE.Material,
  wheelMat: THREE.Material,
  pouchPaperMat: THREE.Material,
  labelDotMat: THREE.Material
): { group: THREE.Group; carriedPouchStack: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();

  // Motorized utility sample cart chassis
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.18), steelMat);
  deck.position.set(0, 0.28, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Yellow safety bumper rails
  const bumperFront = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.09), yellowMat);
  bumperFront.position.set(0, 0.27, 0.58);
  g.add(bumperFront);
  const bumperBack = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.09), yellowMat);
  bumperBack.position.set(0, 0.27, -0.58);
  g.add(bumperBack);

  // Teal electric battery box under deck
  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.68), tealMat);
  battery.position.set(0, 0.19, -0.08);
  battery.castShadow = true;
  g.add(battery);

  // Rear push/control frame & amber safety beacon
  const postGeo = new THREE.BoxGeometry(0.055, 0.72, 0.055);
  for (const px of [-0.34, 0.34]) {
    const p = new THREE.Mesh(postGeo, steelMat);
    p.position.set(px, 0.68, -0.48);
    p.castShadow = true;
    g.add(p);
  }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.07), yellowMat);
  handle.position.set(0, 1.02, -0.48);
  handle.castShadow = true;
  g.add(handle);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 0.09, 8),
    new THREE.MeshStandardMaterial({
      color: 0x38e2d8,
      emissive: 0x1fc7bc,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    })
  );
  beacon.position.set(0, 1.1, -0.48);
  g.add(beacon);

  // Side guard rails on bed
  const railGeo = new THREE.BoxGeometry(0.045, 0.18, 0.88);
  for (const rx of [-0.38, 0.38]) {
    const r = new THREE.Mesh(railGeo, tealMat);
    r.position.set(rx, 0.43, 0.05);
    g.add(r);
  }

  // Carried sealed pouch stack (shown during delivery to Omborga)
  const carriedPouchStack = new THREE.Group();
  carriedPouchStack.position.set(0, 0.35, 0.08);
  for (let i = 0; i < 3; i++) {
    const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, labelDotMat);
    pouch.position.set((i % 2 === 0 ? -0.03 : 0.03), i * 0.135, 0);
    pouch.scale.set(1.25, 1.1, 1.35);
    carriedPouchStack.add(pouch);
  }
  carriedPouchStack.visible = false;
  g.add(carriedPouchStack);

  // Wheels
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wPositions: [number, number, number][] = [
    [-0.43, 0.155, 0.36],
    [0.43, 0.155, 0.36],
    [-0.43, 0.155, -0.36],
    [0.43, 0.155, -0.36],
  ];
  for (const [wx, wy, wz] of wPositions) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  return { group: g, carriedPouchStack, wheels };
}

export function MaydalashScene({
  crusherLevel,
  pulverizerLevel,
  workerCount,
  boostActive,
  driedQueue,
  duplicateCount,
  onConsumeDried,
  onDuplicateStored,
  onPouchDelivered,
  onCrusherCrunch,
  onRiffleSplit,
}: MaydalashSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const crusherLabelRef = useRef<HTMLDivElement>(null);
  const splitterLabelRef = useRef<HTMLDivElement>(null);
  const pulverizerLabelRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef({
    crusherLevel,
    pulverizerLevel,
    workerCount,
    boostActive,
    driedQueue,
    duplicateCount,
    onConsumeDried,
    onDuplicateStored,
    onPouchDelivered,
    onCrusherCrunch,
    onRiffleSplit,
  });
  propsRef.current = {
    crusherLevel,
    pulverizerLevel,
    workerCount,
    boostActive,
    driedQueue,
    duplicateCount,
    onConsumeDried,
    onDuplicateStored,
    onPouchDelivered,
    onCrusherCrunch,
    onRiffleSplit,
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
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // --- Scene & Slate Backdrop ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b434f');
    scene.fog = new THREE.Fog('#3b434f', 68, 125);

    // --- Camera & Clamped Gentle Controls ---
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
    controls.minPolarAngle = 0.48;
    controls.maxPolarAngle = 1.1;
    controls.minAzimuthAngle = -0.18;
    controls.maxAzimuthAngle = 1.42;
    controls.minDistance = 14;
    controls.maxDistance = 56;
    controls.target.set(0.0, 0.9, 0.0);

    const applyResponsiveCamera = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      if (aspect < 0.72) {
        camera.fov = 46;
        camera.position.set(26.8, 23.4, 31.0);
        controls.maxDistance = 56;
      } else if (aspect < 1.1) {
        camera.fov = 36;
        camera.position.set(16.8, 14.8, 19.2);
        controls.maxDistance = 42;
      } else {
        camera.fov = 34;
        camera.position.set(16.5, 14.6, 19.0);
        controls.maxDistance = 40;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    applyResponsiveCamera();
    controls.update();

    // --- Lighting (Matching KesishScene warm sun + soft shadows) ---
    const ambientLight = new THREE.AmbientLight(0xe6dfd2, 0.26);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xe6f0fa, 0x736c63, 0.74);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff3de, 1.82);
    sunLight.position.set(10.5, 15.5, 9.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 38;
    const d = 9.4;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xa3d4f5, 0.6);
    rimLight.position.set(-10, 7.5, -6);
    scene.add(rimLight);

    // --- Procedural Textures ---
    const concreteTex = createConcreteTexture();
    const beltTexMain = createBeltTexture();
    const beltTexSide = createBeltTexture();
    beltTexSide.repeat.set(2.2, 1);
    const hazardTex = createHazardStripeTexture();

    // --- Shared Materials ---
    const floorMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.03,
    });
    const slabEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x525c6a,
      roughness: 0.8,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x7d858e,
      roughness: 0.88,
      metalness: 0.02,
    });
    const wallTrimMat = new THREE.MeshStandardMaterial({
      color: 0x626c77,
      roughness: 0.82,
      metalness: 0.08,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x55606e,
      roughness: 0.56,
      metalness: 0.24,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x424d5a,
      roughness: 0.54,
      metalness: 0.3,
    });
    const stainlessMat = new THREE.MeshStandardMaterial({
      color: 0xd4dde6,
      roughness: 0.28,
      metalness: 0.58,
    });
    const stainlessDarkMat = new THREE.MeshStandardMaterial({
      color: 0x9aa6b4,
      roughness: 0.38,
      metalness: 0.52,
    });
    const windowSkyMat = new THREE.MeshStandardMaterial({
      color: 0x7ec4ef,
      emissive: 0x5ab0e6,
      emissiveIntensity: 0.62,
      roughness: 0.18,
      metalness: 0.04,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xf7b724,
      roughness: 0.38,
      metalness: 0.12,
    });
    const conveyorGreenMat = new THREE.MeshStandardMaterial({
      map: beltTexMain,
      roughness: 0.72,
      metalness: 0.06,
    });
    const conveyorSideGreenMat = new THREE.MeshStandardMaterial({
      map: beltTexSide,
      roughness: 0.72,
      metalness: 0.06,
    });
    const tealMat = new THREE.MeshStandardMaterial({
      color: 0x1f8b8d,
      roughness: 0.44,
      metalness: 0.18,
    });
    const tealDarkMat = new THREE.MeshStandardMaterial({
      color: 0x17686a,
      roughness: 0.5,
      metalness: 0.22,
    });
    const oakMat = new THREE.MeshStandardMaterial({
      color: 0xb98552,
      roughness: 0.78,
      metalness: 0.02,
    });
    const darkOakMat = new THREE.MeshStandardMaterial({
      color: 0x855c34,
      roughness: 0.85,
      metalness: 0.02,
    });
    const rackBlueMat = new THREE.MeshStandardMaterial({
      color: 0x3170bc,
      roughness: 0.5,
      metalness: 0.16,
    });
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x767c82,
      roughness: 0.9,
      metalness: 0.04,
    });
    const chipRockMat = new THREE.MeshStandardMaterial({
      color: 0x8d9398,
      roughness: 0.88,
      metalness: 0.05,
    });
    const driedCrateMat = new THREE.MeshStandardMaterial({
      color: 0xcf9050,
      roughness: 0.72,
      metalness: 0.04,
    });
    const pouchPaperMat = new THREE.MeshStandardMaterial({
      color: 0xf0eadc,
      roughness: 0.74,
      metalness: 0.02,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.62,
      metalness: 0.05,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x353c45, roughness: 0.88 });

    const workerMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      mask: new THREE.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.65, metalness: 0.02 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x327cd0, roughness: 0.74 }),
      shirt: new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.8 }),
      boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
      crate: driedCrateMat,
      rock: rockMat,
    };

    // --- Floor & Diorama Cutaway Base ---
    const floorW = 12.6;
    const floorD = 10.4;
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.56, floorD), [
      slabEdgeMat,
      slabEdgeMat,
      floorMat,
      slabEdgeMat,
      slabEdgeMat,
      slabEdgeMat,
    ]);
    floorMesh.position.set(0, -0.28, 0);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const baseLip = new THREE.Mesh(
      new THREE.BoxGeometry(floorW + 0.18, 0.12, floorD + 0.18),
      gunmetalMat
    );
    baseLip.position.set(0, -0.62, 0);
    scene.add(baseLip);

    // --- Cutaway Back & Left Walls ---
    const wallH = 4.15;
    const wallT = 0.28;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(floorW, wallH, wallT), wallMat);
    backWall.position.set(0, wallH / 2, -floorD / 2 + wallT / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, floorD), wallMat);
    leftWall.position.set(-floorW / 2 + wallT / 2, wallH / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);

    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.28, 0.34), wallTrimMat);
    backBaseboard.position.set(0, 0.14, -floorD / 2 + 0.17);
    scene.add(backBaseboard);

    const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, floorD), wallTrimMat);
    leftBaseboard.position.set(-floorW / 2 + 0.17, 0.14, 0);
    scene.add(leftBaseboard);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(floorW + 0.1, 0.2, 0.38), steelMat);
    backCap.position.set(0, wallH + 0.08, -floorD / 2 + 0.15);
    backCap.castShadow = true;
    scene.add(backCap);

    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, floorD + 0.1), steelMat);
    leftCap.position.set(-floorW / 2 + 0.15, wallH + 0.08, 0);
    leftCap.castShadow = true;
    scene.add(leftCap);

    for (const bx of [-6.08, -2.5, 2.2, 6.08]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH + 0.05, 0.36), steelMat);
      col.position.set(bx, wallH / 2, -floorD / 2 + 0.2);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
    }
    for (const bz of [-2.0, 2.0, 5.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH + 0.05, 0.24), steelMat);
      col.position.set(-floorW / 2 + 0.2, wallH / 2, bz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
    }

    // Sunlit Industrial Windows
    const addWindowBack = (wx: number, wy: number, ww: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, -floorD / 2 + 0.29);
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, wh + 0.2, 0.12), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.14), windowSkyMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, wh, 0.18), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.08, 0.18), steelMat));
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.28, 0.08, 0.24), wallTrimMat);
      sill.position.set(0, -wh / 2 - 0.1, 0.06);
      wg.add(sill);
      scene.add(wg);
    };
    addWindowBack(-4.25, 2.75, 2.1, 1.35);
    addWindowBack(4.1, 2.75, 2.4, 1.35);

    const addWindowLeft = (wz: number, wy: number, wd: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(-floorW / 2 + 0.29, wy, wz);
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, wh + 0.2, wd + 0.2), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, wh, wd), windowSkyMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, wh, 0.08), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, wd), steelMat));
      scene.add(wg);
    };
    addWindowLeft(-0.1, 2.8, 2.4, 1.2);
    addWindowLeft(3.4, 2.8, 1.7, 1.2);

    // Overhead dust-extraction ducting + wall cyclone collector (industrial crushing room touch)
    const dustDuct = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 11.4, 10), stainlessDarkMat);
    dustDuct.rotation.z = Math.PI / 2;
    dustDuct.position.set(0.2, 3.78, -floorD / 2 + 0.48);
    scene.add(dustDuct);

    const cycloneBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12), tealDarkMat);
    cycloneBody.position.set(-4.95, 2.1, -floorD / 2 + 0.78);
    cycloneBody.castShadow = true;
    scene.add(cycloneBody);
    const cycloneCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 12), tealMat);
    cycloneCone.rotation.x = Math.PI;
    cycloneCone.position.set(-4.95, 1.1, -floorD / 2 + 0.78);
    cycloneCone.castShadow = true;
    scene.add(cycloneCone);
    const cyclonePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.25, 10), stainlessDarkMat);
    cyclonePipe.position.set(-4.95, 3.25, -floorD / 2 + 0.65);
    scene.add(cyclonePipe);

    // --- Floor Safety Zones (Safety-Yellow Dashed Outlines) ---
    const inputZone = createDashedZoneGroup(2.5, 3.1);
    inputZone.position.set(-4.2, 0, 1.4);
    scene.add(inputZone);

    const crusherZone = createDashedZoneGroup(2.1, 2.05);
    crusherZone.position.set(-1.65, 0, -0.35);
    scene.add(crusherZone);

    const splitterZone = createDashedZoneGroup(1.85, 1.85);
    splitterZone.position.set(0.75, 0, -0.35);
    scene.add(splitterZone);

    const pulverizerZone = createDashedZoneGroup(2.35, 2.25);
    pulverizerZone.position.set(3.05, 0, -0.35);
    scene.add(pulverizerZone);

    const dockZone = createDashedZoneGroup(2.9, 1.9);
    dockZone.position.set(0.2, 0, 3.35);
    scene.add(dockZone);

    // Omborga Dispatch Dock strip + bollards + reference sample boxes
    const dockStrip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.025, 0.24), hazardMat);
    dockStrip.position.set(0.2, 0.015, 4.18);
    dockStrip.receiveShadow = true;
    scene.add(dockStrip);

    const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.65, 10);
    for (const bx of [-1.1, 1.5]) {
      const b = new THREE.Mesh(bollardGeo, yellowMat);
      b.position.set(bx, 0.325, 4.0);
      b.castShadow = true;
      scene.add(b);
      const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.12, 10), gunmetalMat);
      bCap.position.set(bx, 0.55, 4.0);
      scene.add(bCap);
    }

    // Waiting analytical transport bin at Omborga dock
    const dockBin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.58), rackBlueMat);
    dockBin.position.set(-0.65, 0.22, 3.58);
    dockBin.castShadow = true;
    dockBin.receiveShadow = true;
    scene.add(dockBin);
    const dockBinLid = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.62), tealMat);
    dockBinLid.position.set(-0.65, 0.46, 3.58);
    scene.add(dockBinLid);

    // --- 1. Input Pallets (Dried Core Queue from Kesish) ---
    const palletA = createPallet(oakMat, darkOakMat);
    palletA.position.set(-4.2, 0, 0.72);
    scene.add(palletA);

    const palletB = createPallet(oakMat, darkOakMat);
    palletB.position.set(-4.2, 0, 2.08);
    scene.add(palletB);

    // Dynamic stack of dried crates reflecting `driedQueue`
    const queueCrateSlots: THREE.Group[] = [];
    const palletCenters = [
      new THREE.Vector3(-4.2, 0, 0.72),
      new THREE.Vector3(-4.2, 0, 2.08),
    ];
    for (let layer = 0; layer < 2; layer++) {
      for (const center of palletCenters) {
        for (const ox of [-0.3, 0.3]) {
          for (const oz of [-0.22, 0.22]) {
            const crate = createDriedCoreSampleMesh(driedCrateMat, rockMat);
            crate.position.set(center.x + ox, 0.18 + layer * 0.21, center.z + oz);
            crate.scale.setScalar(1.05);
            crate.visible = false;
            scene.add(crate);
            queueCrateSlots.push(crate);
          }
        }
      }
    }

    // --- 2. Emerald-Green Conveyors ---
    const beltY = 0.78;
    const convZ = -0.35;

    const addConveyorSegment = (
      xStart: number,
      xEnd: number,
      zCenter: number,
      widthZ: number,
      mat: THREE.Material
    ) => {
      const len = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, widthZ + 0.12), steelMat);
      frame.position.set(cx, beltY - 0.08, zCenter);
      frame.castShadow = true;
      frame.receiveShadow = true;
      scene.add(frame);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, widthZ), mat);
      belt.position.set(cx, beltY, zCenter);
      belt.receiveShadow = true;
      scene.add(belt);

      const legGeo = new THREE.BoxGeometry(0.1, beltY - 0.1, 0.1);
      const legPositionsX = len > 2.0 ? [xStart + 0.18, cx, xEnd - 0.18] : [xStart + 0.18, xEnd - 0.18];
      for (const lx of legPositionsX) {
        for (const lz of [zCenter - widthZ / 2, zCenter + widthZ / 2]) {
          const leg = new THREE.Mesh(legGeo, gunmetalMat);
          leg.position.set(lx, (beltY - 0.1) / 2, lz);
          leg.castShadow = true;
          scene.add(leg);
        }
      }
    };

    // Input -> Jaw Crusher -> Riffle Splitter -> Ring Pulverizer -> Exit
    addConveyorSegment(-2.95, 2.25, convZ, 0.74, conveyorGreenMat);
    addConveyorSegment(3.8, 4.75, convZ, 0.72, conveyorGreenMat);

    // Side conveyor from Riffle Splitter back to Dublikat Rack
    const sideLen = 2.65;
    const sideX = 0.75;
    const sideZCenter = -2.02;
    const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, sideLen), steelMat);
    sideFrame.position.set(sideX, beltY - 0.08, sideZCenter);
    sideFrame.castShadow = true;
    sideFrame.receiveShadow = true;
    scene.add(sideFrame);

    const sideBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, sideLen), conveyorSideGreenMat);
    sideBeltMesh.position.set(sideX, beltY, sideZCenter);
    beltTexSide.rotation = Math.PI / 2;
    beltTexSide.center.set(0.5, 0.5);
    sideBeltMesh.receiveShadow = true;
    scene.add(sideBeltMesh);

    const sideLegGeo = new THREE.BoxGeometry(0.09, beltY - 0.1, 0.09);
    for (const lz of [-1.2, -3.15]) {
      for (const lx of [sideX - 0.27, sideX + 0.27]) {
        const leg = new THREE.Mesh(sideLegGeo, gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, lz);
        leg.castShadow = true;
        scene.add(leg);
      }
    }

    // Exit Pallet holding sealed 0.074 mm pouches
    const exitPallet = createPallet(oakMat, darkOakMat);
    exitPallet.position.set(4.65, 0, 1.05);
    scene.add(exitPallet);

    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.92), stainlessDarkMat);
    chute.position.set(4.65, 0.58, 0.35);
    chute.rotation.x = 0.42;
    chute.castShadow = true;
    scene.add(chute);

    // --- 3. Stage 5: Jaw Crusher (2–3 mm) — Dark-Steel & Yellow with Shaking Plate ---
    const crusherGroup = new THREE.Group();
    crusherGroup.position.set(-1.65, 0, convZ);

    // Heavy dark-steel base frame straddling belt
    const crusherLegGeo = new THREE.BoxGeometry(1.38, 0.85, 0.26);
    for (const cz of [-0.58, 0.58]) {
      const sideBase = new THREE.Mesh(crusherLegGeo, gunmetalMat);
      sideBase.position.set(0, 0.425, cz);
      sideBase.castShadow = true;
      sideBase.receiveShadow = true;
      crusherGroup.add(sideBase);
    }

    // Dark-steel jaw chamber housing
    const chamber = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.88, 1.24), gunmetalMat);
    chamber.position.set(0, 1.24, 0);
    chamber.castShadow = true;
    chamber.receiveShadow = true;
    crusherGroup.add(chamber);

    // Hazard stripe bumper band on front
    const crusherBand = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.05), hazardMat);
    crusherBand.position.set(0, 0.92, 0.63);
    crusherGroup.add(crusherBand);

    // Bold industrial yellow tapered feed hopper on top
    const hopperWalls = [
      { pos: [0, 1.9, -0.44], size: [1.34, 0.5, 0.1], rotX: -0.22 },
      { pos: [0, 1.9, 0.44], size: [1.34, 0.5, 0.1], rotX: 0.22 },
      { pos: [-0.62, 1.9, 0], size: [0.1, 0.5, 0.98], rotZ: 0.22 },
      { pos: [0.62, 1.9, 0], size: [0.1, 0.5, 0.98], rotZ: -0.22 },
    ] as const;
    for (const hw of hopperWalls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(hw.size[0], hw.size[1], hw.size[2]), yellowMat);
      m.position.set(hw.pos[0], hw.pos[1], hw.pos[2]);
      if ('rotX' in hw) m.rotation.x = hw.rotX;
      if ('rotZ' in hw) m.rotation.z = hw.rotZ;
      m.castShadow = true;
      m.receiveShadow = true;
      crusherGroup.add(m);
    }

    // Fixed ribbed jaw plate (left interior)
    const fixedJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.72), steelMat);
    fixedJaw.position.set(-0.34, 1.72, 0);
    fixedJaw.rotation.z = -0.18;
    crusherGroup.add(fixedJaw);

    // Animated shaking/oscillating jaw plate (right interior)
    const shakingJaw = new THREE.Group();
    shakingJaw.position.set(0.28, 1.72, 0);
    const jawSlab = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.72), stainlessMat);
    jawSlab.castShadow = true;
    shakingJaw.add(jawSlab);
    // Ridged crushing teeth bars on moving jaw
    for (let r = -2; r <= 2; r++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), gunmetalMat);
      tooth.position.set(-0.09, 0, r * 0.13);
      shakingJaw.add(tooth);
    }
    crusherGroup.add(shakingJaw);

    // Spinning heavy flywheel on front side (+Z)
    const flywheel = new THREE.Group();
    flywheel.position.set(0.12, 1.28, 0.72);
    const wheelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16), steelMat);
    wheelRim.rotation.x = Math.PI / 2;
    wheelRim.castShadow = true;
    flywheel.add(wheelRim);
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.14), yellowMat);
    flywheel.add(spokeA);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 0.14), yellowMat);
    flywheel.add(spokeB);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 10), gunmetalMat);
    hub.rotation.x = Math.PI / 2;
    flywheel.add(hub);
    crusherGroup.add(flywheel);

    scene.add(crusherGroup);

    // --- 4. Stage 6: Stainless-Steel Riffle Splitter (Bo‘lgich) + Dublikat Rack ---
    const splitterGroup = new THREE.Group();
    splitterGroup.position.set(0.75, 0, convZ);

    // Slim stainless arch frame straddling belt
    const splitPostGeo = new THREE.BoxGeometry(0.1, 1.56, 0.1);
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.46, 0.46]) {
        const post = new THREE.Mesh(splitPostGeo, stainlessDarkMat);
        post.position.set(sx, 0.78, sz);
        post.castShadow = true;
        splitterGroup.add(post);
      }
    }

    // Gleaming brushed stainless-steel Jones riffle housing
    const riffleBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.96), stainlessMat);
    riffleBox.position.set(0, 1.38, 0);
    riffleBox.castShadow = true;
    riffleBox.receiveShadow = true;
    splitterGroup.add(riffleBox);

    // Top brushed stainless funnel & alternating riffle divider slots
    const riffleHopper = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.06), stainlessDarkMat);
    riffleHopper.position.set(0, 1.82, 0);
    riffleHopper.castShadow = true;
    splitterGroup.add(riffleHopper);

    for (let s = -3; s <= 3; s++) {
      const slotBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.12, 0.88),
        s % 2 === 0 ? stainlessMat : gunmetalMat
      );
      slotBar.position.set(s * 0.13, 1.94, 0);
      splitterGroup.add(slotBar);
    }

    // Angled side discharge chute toward Dublikat conveyor (-Z)
    const sideChute = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.56), stainlessMat);
    sideChute.position.set(0, 1.04, -0.58);
    sideChute.rotation.x = -0.35;
    sideChute.castShadow = true;
    splitterGroup.add(sideChute);

    // Cobalt badge trim on splitter front
    const splitTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.04), rackBlueMat);
    splitTrim.position.set(0, 1.38, 0.49);
    splitterGroup.add(splitTrim);

    // Tiny animated diverter flap inside front window
    const diverterFlap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), yellowMat);
    diverterFlap.position.set(0, 1.18, 0.49);
    splitterGroup.add(diverterFlap);

    scene.add(splitterGroup);

    // --- Dublikat Archive Rack (Oak + Cobalt Blue) ---
    const rackGroup = new THREE.Group();
    rackGroup.position.set(0.75, 0, -4.08);
    const rackW = 2.6;
    const rackD = 0.92;
    const rackH = 2.55;

    const upGeo = new THREE.BoxGeometry(0.11, rackH, 0.11);
    for (const rx of [-rackW / 2, rackW / 2]) {
      for (const rz of [-rackD / 2, rackD / 2]) {
        const up = new THREE.Mesh(upGeo, rackBlueMat);
        up.position.set(rx, rackH / 2, rz);
        up.castShadow = true;
        rackGroup.add(up);
      }
    }

    const shelfHeights = [0.35, 1.05, 1.75, 2.42];
    const shelfGeo = new THREE.BoxGeometry(rackW + 0.04, 0.08, rackD - 0.02);
    shelfHeights.forEach((sy, idx) => {
      const shelf = new THREE.Mesh(shelfGeo, idx === shelfHeights.length - 1 ? rackBlueMat : oakMat);
      shelf.position.set(0, sy, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      rackGroup.add(shelf);
    });

    // Dynamic duplicate sample trays filling the Dublikat rack
    const dupRackSlots: THREE.Group[] = [];
    for (let tier = 0; tier < 3; tier++) {
      const sy = shelfHeights[tier] + 0.05;
      for (let col = 0; col < 5; col++) {
        const sx = -0.96 + col * 0.48;
        for (let row = 0; row < 2; row++) {
          const tray = createCrushedGravelTrayMesh(stainlessMat, chipRockMat, rackBlueMat);
          tray.position.set(sx, sy, row === 0 ? 0.18 : -0.18);
          tray.scale.setScalar(0.86);
          tray.visible = false;
          rackGroup.add(tray);
          dupRackSlots.push(tray);
        }
      }
    }
    scene.add(rackGroup);

    // --- 5. Stage 7: Round Teal & Steel Ring Pulverizer (0.074 mm) ---
    const pulverizerGroup = new THREE.Group();
    pulverizerGroup.position.set(3.05, 0, convZ);

    // Heavy octagonal steel pedestal
    const pulvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.62, 12), gunmetalMat);
    pulvBase.position.y = 0.31;
    pulvBase.castShadow = true;
    pulvBase.receiveShadow = true;
    pulverizerGroup.add(pulvBase);

    // Round teal cylindrical grinding drum
    const pulvDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 1.18, 20), tealMat);
    pulvDrum.position.y = 1.21;
    pulvDrum.castShadow = true;
    pulvDrum.receiveShadow = true;
    pulverizerGroup.add(pulvDrum);

    // Brushed stainless-steel clamping rings around drum
    for (const ry of [0.76, 1.66]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 20), stainlessMat);
      ring.position.y = ry;
      ring.castShadow = true;
      pulverizerGroup.add(ring);
    }

    // Steel top pressure lid + spinning rotor cap
    const pulvLid = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.22, 20), steelMat);
    pulvLid.position.y = 1.9;
    pulvLid.castShadow = true;
    pulverizerGroup.add(pulvLid);

    const pulvRotor = new THREE.Group();
    pulvRotor.position.y = 2.08;
    const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 14), stainlessMat);
    rotorHub.castShadow = true;
    pulvRotor.add(rotorHub);
    const rotorBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.14), yellowMat);
    rotorBar.position.y = 0.06;
    rotorBar.castShadow = true;
    pulvRotor.add(rotorBar);
    pulverizerGroup.add(pulvRotor);

    // Front gauge panel + glowing teal status indicator
    const gaugePanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.12), steelMat);
    gaugePanel.position.set(0, 1.24, 0.85);
    pulverizerGroup.add(gaugePanel);
    const gaugeLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0x5ef2e6,
        emissive: 0x22d3c5,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      })
    );
    gaugeLed.position.set(0, 1.34, 0.91);
    pulverizerGroup.add(gaugeLed);

    // Powder exhaust vent stack on back-top
    const ventStack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.9, 10), stainlessDarkMat);
    ventStack.position.set(-0.32, 2.38, -0.35);
    ventStack.castShadow = true;
    pulverizerGroup.add(ventStack);

    // Soft teal accent light on pulverizer front
    const pulvLight = new THREE.PointLight(0x4be3d6, 1.8, 4.6, 1.6);
    pulvLight.position.set(0, 1.35, 1.25);
    pulverizerGroup.add(pulvLight);

    scene.add(pulverizerGroup);

    // --- 6. Omborga Sample Delivery Cart ---
    const cart = createOmborgaCart(
      tealMat,
      yellowMat,
      steelMat,
      wheelMat,
      pouchPaperMat,
      yellowMat
    );
    cart.group.position.set(4.05, 0, 2.38);
    cart.group.rotation.y = Math.PI;
    scene.add(cart.group);

    // --- Dynamic Simulation Collections ---
    const workers: WorkerActor[] = [];
    const syncWorkers = () => {
      const targetCount = Math.max(2, Math.min(6, propsRef.current.workerCount));
      while (workers.length < targetCount) {
        const idx = workers.length;
        const palletPos = new THREE.Vector3(-3.42, 0, idx % 2 === 0 ? 0.85 : 1.98);
        const dropPos = new THREE.Vector3(-2.78, 0, idx % 2 === 0 ? 0.25 : 0.34);
        const w = createMaskedWorkerActor(workerMats, palletPos, dropPos, (idx * 0.42) % 1);
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    const driedInputs: DriedInputEntity[] = [];
    const crushedTrays: CrushedTrayEntity[] = [];
    const duplicateTrays: DuplicateTrayEntity[] = [];
    const waitingPouches: WaitingPouchEntity[] = [];
    const particles: Particle[] = [];

    // Seed initial pipeline entities so Maydalash feels immediately alive at frame 1!
    const seedDriedInput = (x: number) => {
      const mesh = createDriedCoreSampleMesh(driedCrateMat, rockMat);
      mesh.position.set(x, beltY + 0.03, convZ);
      scene.add(mesh);
      driedInputs.push({ mesh, x });
    };
    seedDriedInput(-2.55);

    const seedCrushedTray = (x: number, stage: 'toSplitter' | 'toPulverizer') => {
      const mesh = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
      mesh.position.set(x, beltY + 0.03, convZ);
      scene.add(mesh);
      crushedTrays.push({ mesh, x, stage, timer: 0 });
    };
    seedCrushedTray(-0.35, 'toSplitter');
    seedCrushedTray(1.55, 'toPulverizer');

    const addWaitingPouch = () => {
      if (waitingPouches.length >= 6) return;
      const idx = waitingPouches.length;
      const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const pos = new THREE.Vector3(4.36 + col * 0.54, 0.2 + row * 0.16, 1.05);
      pouch.position.copy(pos);
      scene.add(pouch);
      waitingPouches.push({ mesh: pouch, pos });
    };
    addWaitingPouch();

    // Shared particle geometries & materials
    const chipGeo = new THREE.DodecahedronGeometry(0.055, 0);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.9 });
    const powderGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const powderBaseMat = new THREE.MeshStandardMaterial({
      color: 0xeff2ed,
      transparent: true,
      opacity: 0.68,
      roughness: 1,
    });

    const spawnRockChips = () => {
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(chipGeo, chipMat);
        m.position.set(
          -1.65 + (Math.random() - 0.5) * 0.36,
          1.98 + Math.random() * 0.14,
          convZ + (Math.random() - 0.5) * 0.32
        );
        m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        scene.add(m);
        particles.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 2.1,
            1.7 + Math.random() * 1.9,
            (Math.random() - 0.5) * 2.0
          ),
          life: 0,
          maxLife: 0.38 + Math.random() * 0.24,
          kind: 'chip',
        });
      }
    };

    const spawnPowderPuff = () => {
      const m = new THREE.Mesh(powderGeo, powderBaseMat.clone());
      m.position.set(
        2.73 + (Math.random() - 0.5) * 0.22,
        2.88 + Math.random() * 0.08,
        convZ - 0.35 + (Math.random() - 0.5) * 0.22
      );
      m.scale.setScalar(0.5 + Math.random() * 0.3);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.35,
          0.72 + Math.random() * 0.35,
          (Math.random() - 0.5) * 0.25
        ),
        life: 0,
        maxLife: 1.65 + Math.random() * 0.55,
        kind: 'powder',
      });
    };

    // --- Omborga Cart Delivery State Machine ---
    let cartState: 'idle' | 'toDock' | 'delivering' | 'toPallet' = 'idle';
    let cartTimer = 0;
    const palletStop = new THREE.Vector3(4.05, 0, 2.38);
    const dockStop = new THREE.Vector3(0.75, 0, 3.15);

    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    // Carefully staggered 3D anchors so badges NEVER overlap on 390x844 mobile portrait
    const crusherLabelWorld = new THREE.Vector3(-2.35, 2.38, convZ + 0.45);
    const splitterLabelWorld = new THREE.Vector3(0.95, 3.35, convZ - 1.35);
    const pulverizerLabelWorld = new THREE.Vector3(3.65, 2.45, convZ + 0.55);
    const dockPopupWorld = new THREE.Vector3(0.35, 1.55, 3.25);

    // --- Main 60fps Animation Loop ---
    let prevTime = performance.now();
    let powderAcc = 0;
    let crushPulse = 0;
    let pulverizePulse = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = (now - prevTime) / 1000;
      prevTime = now;
      const dt = Math.min(rawDt, 0.05);

      const {
        crusherLevel: cLvl,
        pulverizerLevel: pLvl,
        boostActive: boosted,
        driedQueue: queueCount,
        duplicateCount: dupCount,
      } = propsRef.current;

      const globalMult = boosted ? 2.0 : 1.0;
      const crusherSpeed = (0.9 + (cLvl - 1) * 0.24) * globalMult;
      const pulvSpeed = (0.92 + (pLvl - 1) * 0.24) * globalMult;
      const beltSpeed = (0.96 + (cLvl - 1) * 0.14) * globalMult;

      syncWorkers();

      // Visually sync incoming dried core crates on input pallets
      const visibleQueueCrates = Math.min(queueCrateSlots.length, queueCount);
      for (let i = 0; i < queueCrateSlots.length; i++) {
        queueCrateSlots[i].visible = i < visibleQueueCrates;
      }

      // Visually fill the cobalt-and-oak Dublikat Rack
      const visibleDupCount = Math.min(dupRackSlots.length, Math.max(2, dupCount));
      for (let i = 0; i < dupRackSlots.length; i++) {
        dupRackSlots[i].visible = i < visibleDupCount;
      }

      // Animate Jaw Crusher shaking plate & flywheel
      crushPulse = Math.max(0, crushPulse - dt * 2.2);
      const jawFreq = (0.018 + cLvl * 0.002) * globalMult;
      const jawAmp = 0.055 + crushPulse * 0.04;
      shakingJaw.position.x = 0.24 + Math.sin(now * jawFreq) * jawAmp;
      shakingJaw.rotation.z = 0.16 + Math.cos(now * jawFreq) * 0.08;
      flywheel.rotation.z -= dt * (5.2 + cLvl * 1.1) * globalMult;

      // Subtle Riffle Splitter diverter motion
      diverterFlap.rotation.z = Math.sin(now * 0.008 * globalMult) * 0.22;

      // Animate Ring Pulverizer rotor spin & gentle grinding vibration
      pulverizePulse = Math.max(0, pulverizePulse - dt * 1.8);
      pulvRotor.rotation.y += dt * (6.2 + pLvl * 1.3) * globalMult;
      const vibAmp = (0.008 + pulverizePulse * 0.012) * (boosted ? 1.4 : 1.0);
      pulvDrum.position.x = Math.sin(now * 0.055) * vibAmp;
      pulvDrum.position.z = Math.cos(now * 0.062) * vibAmp;
      pulvLight.intensity = (boosted ? 2.5 : 1.75) + Math.sin(now * 0.01) * 0.25;

      // Scroll emerald conveyor belts
      beltTexMain.offset.x -= dt * 0.72 * beltSpeed;
      beltTexSide.offset.x -= dt * 0.55 * crusherSpeed;

      // --- Update Masked Workers ---
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const wSpeed = w.speed * globalMult;

        if (w.phase === 'toPallet') {
          w.t += dt * wSpeed * 0.9;
          w.group.position.lerpVectors(w.dropPos, w.palletPos, Math.min(1, w.t));
          w.group.lookAt(w.palletPos.x, 0, w.palletPos.z);
          const swing = Math.sin(now * 0.011 * globalMult + w.bobOffset) * 0.45;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -swing * 0.7;
          w.rightArm.rotation.x = swing * 0.7;
          w.group.position.y = Math.abs(Math.sin(now * 0.011 * globalMult + w.bobOffset)) * 0.045;
          if (w.t >= 1) {
            w.phase = 'waiting';
            w.t = 0;
          }
        } else if (w.phase === 'waiting') {
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = 0;
          w.rightArm.rotation.x = 0;
          w.group.position.y = 0;
          if (propsRef.current.driedQueue > 0 && driedInputs.length < 4) {
            propsRef.current.onConsumeDried();
            w.phase = 'picking';
            w.t = 0;
          }
        } else if (w.phase === 'picking') {
          w.t += dt * wSpeed * 2.0;
          w.leftArm.rotation.x = -1.1;
          w.rightArm.rotation.x = -1.1;
          if (w.t >= 1) {
            w.carriedTray.visible = true;
            w.phase = 'toConveyor';
            w.t = 0;
          }
        } else if (w.phase === 'toConveyor') {
          w.t += dt * wSpeed * 0.78;
          w.group.position.lerpVectors(w.palletPos, w.dropPos, Math.min(1, w.t));
          w.group.lookAt(w.dropPos.x, 0, w.dropPos.z);
          const swing = Math.sin(now * 0.01 * globalMult + w.bobOffset) * 0.42;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -1.05;
          w.rightArm.rotation.x = -1.05;
          w.group.position.y = Math.abs(Math.sin(now * 0.01 * globalMult + w.bobOffset)) * 0.04;
          if (w.t >= 1) {
            w.phase = 'placing';
            w.t = 0;
          }
        } else if (w.phase === 'placing') {
          w.t += dt * wSpeed * 2.2;
          if (w.t >= 0.45 && w.carriedTray.visible) {
            w.carriedTray.visible = false;
            const sample = createDriedCoreSampleMesh(driedCrateMat, rockMat);
            sample.position.set(-2.78, beltY + 0.03, convZ + (Math.random() - 0.5) * 0.05);
            scene.add(sample);
            driedInputs.push({ mesh: sample, x: -2.78 });
          }
          if (w.t >= 1) {
            w.phase = 'toPallet';
            w.t = 0;
          }
        }
      }

    const disposeTransientGroup = (group: THREE.Group) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.geometry) {
          child.geometry.dispose();
        }
      });
    };

      // --- Stage 5: Dried Samples -> Jaw Crusher (2–3 mm) ---
      for (let i = driedInputs.length - 1; i >= 0; i--) {
        const item = driedInputs[i];
        item.x += dt * beltSpeed * 0.94;
        item.mesh.position.x = item.x;
        if (item.x >= -1.72) {
          scene.remove(item.mesh);
          disposeTransientGroup(item.mesh);
          driedInputs.splice(i, 1);

          crushPulse = 1.0;
          spawnRockChips();
          propsRef.current.onCrusherCrunch?.();

          const crushed = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
          crushed.position.set(-1.02, beltY + 0.03, convZ);
          scene.add(crushed);
          crushedTrays.push({ mesh: crushed, x: -1.02, stage: 'toSplitter', timer: 0 });
        }
      }

      // --- Stage 6 (Bo‘lgich) & Stage 7 (0.074 mm Ring Pulverizer) ---
      for (let i = crushedTrays.length - 1; i >= 0; i--) {
        const ct = crushedTrays[i];
        if (ct.stage === 'toSplitter') {
          ct.x += dt * beltSpeed * 0.94;
          ct.mesh.position.x = ct.x;
          if (ct.x >= 0.65) {
            // Split at Riffle Splitter: send duplicate tray back to Dublikat Rack & continue main branch
            ct.stage = 'toPulverizer';
            ct.x = 1.12;
            ct.mesh.position.x = ct.x;
            propsRef.current.onRiffleSplit?.();

            const dupTray = createCrushedGravelTrayMesh(stainlessMat, chipRockMat, rackBlueMat);
            dupTray.position.set(0.75, beltY + 0.03, convZ - 0.42);
            scene.add(dupTray);
            duplicateTrays.push({ mesh: dupTray, z: convZ - 0.42 });
          }
        } else if (ct.stage === 'toPulverizer') {
          ct.x += dt * beltSpeed * 0.94;
          ct.mesh.position.x = ct.x;
          if (ct.x >= 2.28) {
            ct.stage = 'insidePulverizer';
            ct.mesh.visible = false;
            ct.timer = 0;
            pulverizePulse = 1.0;
          }
        } else if (ct.stage === 'insidePulverizer') {
          ct.timer += dt * pulvSpeed;
          if (ct.timer >= 1.25) {
            // Replace gravel tray with sealed 0.074 mm analytical pouch
            scene.remove(ct.mesh);
            disposeTransientGroup(ct.mesh);
            const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
            ct.mesh = pouch;
            ct.x = 3.85;
            pouch.position.set(ct.x, beltY + 0.03, convZ);
            scene.add(pouch);
            ct.stage = 'exitingPouch';
            spawnPowderPuff();
          }
        } else {
          ct.x += dt * beltSpeed * 0.98;
          ct.mesh.position.x = ct.x;
          if (ct.x >= 4.72) {
            scene.remove(ct.mesh);
            disposeTransientGroup(ct.mesh);
            crushedTrays.splice(i, 1);
            addWaitingPouch();
          }
        }
      }

      // --- Update Duplicate Trays riding side conveyor -> Dublikat Rack ---
      for (let i = duplicateTrays.length - 1; i >= 0; i--) {
        const dtItem = duplicateTrays[i];
        dtItem.z -= dt * crusherSpeed * 0.96;
        dtItem.mesh.position.z = dtItem.z;
        if (dtItem.z <= -3.35) {
          scene.remove(dtItem.mesh);
          disposeTransientGroup(dtItem.mesh);
          duplicateTrays.splice(i, 1);
          propsRef.current.onDuplicateStored();
        }
      }

      // --- Fine Pale Powder Puffs from Ring Pulverizer ---
      powderAcc += dt * (boosted ? 2.1 : 1.0);
      if (powderAcc >= 0.56) {
        powderAcc = 0;
        spawnPowderPuff();
      }

      // --- Update Particles (Flying Rock Chips & Pale Powder Puffs) ---
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        const frac = p.life / p.maxLife;
        if (frac >= 1) {
          scene.remove(p.mesh);
          if (p.kind === 'powder') {
            (p.mesh.material as THREE.Material).dispose();
          }
          particles.splice(i, 1);
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.kind === 'powder') {
          p.mesh.scale.setScalar(0.5 + frac * 1.18);
          (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.62;
        } else {
          p.vel.y -= 7.4 * dt;
          p.mesh.rotation.x += dt * 7;
          p.mesh.rotation.y += dt * 5;
          p.mesh.scale.setScalar(1 - frac * 0.55);
        }
      }

      // --- Omborga Cart Delivery Loop ---
      const cartSpeed = (2.15 + (pLvl - 1) * 0.25) * globalMult;
      if (cartState === 'idle') {
        cart.group.position.lerp(palletStop, dt * 3);
        if (waitingPouches.length > 0) {
          const pouch = waitingPouches.pop()!;
          scene.remove(pouch.mesh);
          disposeTransientGroup(pouch.mesh);
          cart.carriedPouchStack.visible = true;
          cartState = 'toDock';
          cartTimer = 0;
        }
      } else if (cartState === 'toDock') {
        const dir = tempVec.copy(dockStop).sub(cart.group.position);
        const dist = dir.length();
        if (dist < 0.08) {
          cartState = 'delivering';
          cartTimer = 0;
        } else {
          dir.normalize();
          cart.group.position.addScaledVector(dir, Math.min(dist, cartSpeed * dt));
          cart.group.rotation.y = Math.atan2(dir.x, dir.z);
          cart.wheels.forEach((w) => (w.rotation.x += dt * cartSpeed * 5));
        }
      } else if (cartState === 'delivering') {
        cartTimer += dt * globalMult;
        if (cartTimer >= 0.35 && cart.carriedPouchStack.visible) {
          cart.carriedPouchStack.visible = false;
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onPouchDelivered(pt.x, pt.y);
        }
        if (cartTimer >= 0.72) {
          cartState = 'toPallet';
        }
      } else if (cartState === 'toPallet') {
        const dir = tempVec.copy(palletStop).sub(cart.group.position);
        const dist = dir.length();
        if (dist < 0.08) {
          cartState = 'idle';
        } else {
          dir.normalize();
          cart.group.position.addScaledVector(dir, Math.min(dist, cartSpeed * dt));
          cart.group.rotation.y = Math.atan2(dir.x, dir.z);
          cart.wheels.forEach((w) => (w.rotation.x += dt * cartSpeed * 5));
        }
      }

      // --- Render & Project Minimal Crisp 3D Badges ---
      controls.update();
      renderer.render(scene, camera);

      if (crusherLabelRef.current) {
        const p = projectToScreen(crusherLabelWorld);
        crusherLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (splitterLabelRef.current) {
        const p = projectToScreen(splitterLabelWorld);
        splitterLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (pulverizerLabelRef.current) {
        const p = projectToScreen(pulverizerLabelWorld);
        pulverizerLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => applyResponsiveCamera();
    window.addEventListener('resize', handleResize);

    // --- Full Three.js Disposal on Unmount ---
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
      geometries.add(chipGeo);
      geometries.add(powderGeo);
      materials.add(chipMat);
      materials.add(powderBaseMat);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      concreteTex.dispose();
      beltTexMain.dispose();
      beltTexSide.dispose();
      hazardTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Minimal crisp floating machine badges (staggered for zero overlap on 390x844) */}
      <div
        ref={crusherLabelRef}
        id="badge-crusher"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-amber-300/55 bg-[#1a1510]/82 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-100 shadow-lg backdrop-blur-md font-mono-num"
        style={{ willChange: 'transform' }}
      >
        2–3 mm
      </div>
      <div
        ref={splitterLabelRef}
        id="badge-splitter"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-sky-300/55 bg-[#131b24]/82 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-sky-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Bo‘lgich
      </div>
      <div
        ref={pulverizerLabelRef}
        id="badge-pulverizer"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-teal-300/60 bg-[#0e2022]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-teal-100 shadow-lg backdrop-blur-md font-mono-num"
        style={{ willChange: 'transform' }}
      >
        0.074 mm
      </div>
    </div>
  );
}
