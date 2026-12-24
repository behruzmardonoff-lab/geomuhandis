import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface OmborSceneProps {
  archiveCount: number;
  duplicateCount: number;
  labQueue: number;
  shelfLevel: number;
  workerCount: number;
  boostActive: boolean;
  arbitrationPending: boolean;
  arbitrationPulseNonce: number;
  onRunArbitration: (screenX: number, screenY: number) => void;
}

interface CartWorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  wheels: THREE.Mesh[];
  cargoCore: THREE.Group;
  cargoPouch: THREE.Group;
  waypoints: THREE.Vector3[];
  segIdx: number;
  segT: number;
  speed: number;
  bobOffset: number;
  mode: 'archive' | 'maydalash' | 'lab';
}

interface BeltPacket {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  pos: number;
  end: number;
}

interface SparkBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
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
      ctx.fillStyle = `rgb(${shade + 2}, ${shade + 1}, ${shade - 1})`;
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
    }
  }

  let seed = 6101;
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
  tex.repeat.set(3, 1);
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

function createHalfCoreSample(rockMat: THREE.Material, cutFaceMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const halfGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.44, 10, 1, false, 0, Math.PI);
  const halfMesh = new THREE.Mesh(halfGeo, rockMat);
  halfMesh.rotation.z = Math.PI / 2;
  halfMesh.rotation.x = Math.PI;
  halfMesh.castShadow = true;
  g.add(halfMesh);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), cutFaceMat);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.002;
  g.add(face);
  return g;
}

function createDuplicateTray(
  stainlessMat: THREE.Material,
  rockMat: THREE.Material,
  tagMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.3), stainlessMat);
  pan.position.y = 0.04;
  pan.castShadow = true;
  g.add(pan);
  const mound = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.2), rockMat);
  mound.position.y = 0.095;
  g.add(mound);
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), tagMat);
  tag.position.set(0, 0.05, 0.16);
  g.add(tag);
  return g;
}

function createSealedPouch(
  pouchMat: THREE.Material,
  tealMat: THREE.Material,
  yellowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.24), pouchMat);
  body.position.y = 0.055;
  body.castShadow = true;
  g.add(body);
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.035, 0.045), tealMat);
  seal.position.set(0, 0.112, -0.08);
  g.add(seal);
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.07), yellowMat);
  label.position.set(0.02, 0.112, 0.03);
  g.add(label);
  return g;
}

function createCartPushingWorker(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    overalls: THREE.Material;
    shirt: THREE.Material;
    boots: THREE.Material;
    steel: THREE.Material;
    wheel: THREE.Material;
    rock: THREE.Material;
    cutFace: THREE.Material;
    pouch: THREE.Material;
    teal: THREE.Material;
    yellow: THREE.Material;
  },
  waypoints: THREE.Vector3[],
  mode: 'archive' | 'maydalash' | 'lab',
  startT: number
): CartWorkerActor {
  const group = new THREE.Group();

  // --- Worker figure behind the cart handle ---
  const workerOffsetZ = -0.34;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.22, 6, 10), mats.overalls);
  torso.position.set(0, 0.55, workerOffsetZ);
  torso.castShadow = true;
  group.add(torso);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.2), mats.shirt);
  shoulders.position.set(0, 0.66, workerOffsetZ);
  shoulders.castShadow = true;
  group.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), mats.skin);
  head.position.set(0, 0.88, workerOffsetZ);
  head.castShadow = true;
  group.add(head);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  dome.position.set(0, 0.92, workerOffsetZ);
  dome.castShadow = true;
  group.add(dome);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.03, 12), mats.helmet);
  brim.position.set(0, 0.915, workerOffsetZ + 0.025);
  group.add(brim);

  const legGeo = new THREE.CapsuleGeometry(0.062, 0.16, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.overalls);
  leftLeg.position.set(-0.08, 0.23, workerOffsetZ);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.overalls);
  rightLeg.position.set(0.08, 0.23, workerOffsetZ);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.1, 0.075, 0.16);
  const lBoot = new THREE.Mesh(bootGeo, mats.boots);
  lBoot.position.set(0, -0.13, 0.03);
  leftLeg.add(lBoot);
  const rBoot = new THREE.Mesh(bootGeo, mats.boots);
  rBoot.position.set(0, -0.13, 0.03);
  rightLeg.add(rBoot);

  // Arms reaching forward onto the pushcart handle
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.22, 4, 8);
  for (const ax of [-0.19, 0.19]) {
    const arm = new THREE.Mesh(armGeo, mats.shirt);
    arm.position.set(ax, 0.64, workerOffsetZ + 0.17);
    arm.rotation.x = Math.PI * 0.42;
    arm.castShadow = true;
    group.add(arm);
  }

  // --- Wheeled Push Cart in front of worker (+Z) ---
  const cartDeck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.78), mats.steel);
  cartDeck.position.set(0, 0.24, 0.3);
  cartDeck.castShadow = true;
  cartDeck.receiveShadow = true;
  group.add(cartDeck);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.05), mats.yellow);
  handleBar.position.set(0, 0.68, -0.05);
  group.add(handleBar);
  for (const hx of [-0.26, 0.26]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.44, 0.045), mats.steel);
    post.position.set(hx, 0.46, -0.05);
    group.add(post);
  }

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.27, 0.02],
    [0.27, 0.02],
    [-0.27, 0.56],
    [0.27, 0.56],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.wheel);
    w.position.set(wx, 0.1, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  // Cargo variant A: 1/2 Core tray
  const cargoCore = new THREE.Group();
  cargoCore.position.set(0, 0.29, 0.32);
  for (let i = 0; i < 2; i++) {
    const half = createHalfCoreSample(mats.rock, mats.cutFace);
    half.position.set(0, 0.08, i === 0 ? -0.14 : 0.14);
    cargoCore.add(half);
  }
  cargoCore.visible = mode !== 'lab';
  group.add(cargoCore);

  // Cargo variant B: Sealed 0.074 mm pouches for Labga
  const cargoPouch = new THREE.Group();
  cargoPouch.position.set(0, 0.29, 0.32);
  for (let i = 0; i < 2; i++) {
    const p = createSealedPouch(mats.pouch, mats.teal, mats.yellow);
    p.position.set(0, i * 0.115, 0);
    cargoPouch.add(p);
  }
  cargoPouch.visible = mode === 'lab';
  group.add(cargoPouch);

  group.position.copy(waypoints[0]);

  return {
    group,
    leftLeg,
    rightLeg,
    wheels,
    cargoCore,
    cargoPouch,
    waypoints,
    segIdx: 0,
    segT: startT,
    speed: 0.42 + Math.random() * 0.1,
    bobOffset: Math.random() * Math.PI * 2,
    mode,
  };
}

export function OmborScene({
  archiveCount,
  duplicateCount,
  labQueue,
  shelfLevel,
  workerCount,
  boostActive,
  arbitrationPending,
  arbitrationPulseNonce,
  onRunArbitration,
}: OmborSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const kesishDoorLabelRef = useRef<HTMLDivElement>(null);
  const maydalashDoorLabelRef = useRef<HTMLDivElement>(null);
  const labDoorLabelRef = useRef<HTMLDivElement>(null);
  const arbitrajLabelRef = useRef<HTMLButtonElement>(null);

  const propsRef = useRef({
    archiveCount,
    duplicateCount,
    labQueue,
    shelfLevel,
    workerCount,
    boostActive,
    arbitrationPending,
    arbitrationPulseNonce,
    onRunArbitration,
  });
  propsRef.current = {
    archiveCount,
    duplicateCount,
    labQueue,
    shelfLevel,
    workerCount,
    boostActive,
    arbitrationPending,
    arbitrationPulseNonce,
    onRunArbitration,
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

    // --- Camera & Clamped Controls ---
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

    // --- Balanced Warm Sun + Soft Fill Lighting ---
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

    const rimLight = new THREE.DirectionalLight(0xa3d4f5, 0.58);
    rimLight.position.set(-10, 7.5, -6);
    scene.add(rimLight);

    // --- Procedural Textures & Shared Materials ---
    const concreteTex = createConcreteTexture();
    const beltTexIn = createBeltTexture();
    const beltTexOut = createBeltTexture();
    const beltTexLab = createBeltTexture();
    beltTexLab.rotation = -Math.PI / 2;
    beltTexLab.center.set(0.5, 0.5);
    const hazardTex = createHazardStripeTexture();

    const floorMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.03 });
    const slabEdgeMat = new THREE.MeshStandardMaterial({ color: 0x525c6a, roughness: 0.8, metalness: 0.08 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x7d858e, roughness: 0.88, metalness: 0.02 });
    const wallTrimMat = new THREE.MeshStandardMaterial({ color: 0x626c77, roughness: 0.82, metalness: 0.08 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.56, metalness: 0.24 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x424d5a, roughness: 0.54, metalness: 0.3 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd0dae3, roughness: 0.3, metalness: 0.55 });
    const windowSkyMat = new THREE.MeshStandardMaterial({
      color: 0x7ec4ef,
      emissive: 0x5ab0e6,
      emissiveIntensity: 0.62,
      roughness: 0.18,
      metalness: 0.04,
    });
    const glassTealMat = new THREE.MeshStandardMaterial({
      color: 0x8be4ec,
      transparent: true,
      opacity: 0.32,
      roughness: 0.12,
      metalness: 0.1,
    });
    const tealMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.45, metalness: 0.18 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.12 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.5, metalness: 0.14 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xb98552, roughness: 0.78, metalness: 0.02 });
    const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x855c34, roughness: 0.85, metalness: 0.02 });
    const rackBlueMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.48, metalness: 0.18 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.9, metalness: 0.04 });
    const cutFaceMat = new THREE.MeshStandardMaterial({ color: 0xd0c9b9, roughness: 0.62, metalness: 0.04 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.74, metalness: 0.02 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62, metalness: 0.05 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x353c45, roughness: 0.88 });
    const beltInMat = new THREE.MeshStandardMaterial({ map: beltTexIn, roughness: 0.72, metalness: 0.06 });
    const beltOutMat = new THREE.MeshStandardMaterial({ map: beltTexOut, roughness: 0.72, metalness: 0.06 });
    const beltLabMat = new THREE.MeshStandardMaterial({ map: beltTexLab, roughness: 0.72, metalness: 0.06 });

    const workerMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x2f75c4, roughness: 0.74 }),
      shirt: new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.8 }),
      boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
      steel: steelMat,
      wheel: wheelMat,
      rock: rockMat,
      cutFace: cutFaceMat,
      pouch: pouchMat,
      teal: tealMat,
      yellow: yellowMat,
    };

    // --- Floor Slab & Cutaway Walls ---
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

    const wallH = 4.15;
    const wallT = 0.28;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(floorW, wallH, wallT), wallMat);
    backWall.position.set(0, wallH / 2, -floorD / 2 + wallT / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);

    // Left wall split around the Kesishdan doorway opening (z from -1.0 to +1.7)
    const leftWallBack = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 4.2), wallMat);
    leftWallBack.position.set(-floorW / 2 + wallT / 2, wallH / 2, -3.1);
    leftWallBack.receiveShadow = true;
    leftWallBack.castShadow = true;
    scene.add(leftWallBack);

    const leftWallFront = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, 3.5), wallMat);
    leftWallFront.position.set(-floorW / 2 + wallT / 2, wallH / 2, 3.45);
    leftWallFront.receiveShadow = true;
    leftWallFront.castShadow = true;
    scene.add(leftWallFront);

    const leftWallHeader = new THREE.Mesh(new THREE.BoxGeometry(wallT, 1.55, 2.7), wallMat);
    leftWallHeader.position.set(-floorW / 2 + wallT / 2, wallH - 0.775, 0.35);
    leftWallHeader.castShadow = true;
    scene.add(leftWallHeader);

    // Baseboards & steel caps
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.28, 0.34), wallTrimMat);
    backBaseboard.position.set(0, 0.14, -floorD / 2 + 0.17);
    scene.add(backBaseboard);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(floorW + 0.1, 0.2, 0.38), steelMat);
    backCap.position.set(0, wallH + 0.08, -floorD / 2 + 0.15);
    backCap.castShadow = true;
    scene.add(backCap);

    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, floorD + 0.1), steelMat);
    leftCap.position.set(-floorW / 2 + 0.15, wallH + 0.08, 0);
    leftCap.castShadow = true;
    scene.add(leftCap);

    for (const bx of [-6.08, -0.1, 6.08]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH + 0.05, 0.36), steelMat);
      col.position.set(bx, wallH / 2, -floorD / 2 + 0.2);
      col.castShadow = true;
      scene.add(col);
    }

    // Back wall sunlit windows above the storage racks
    const addWindowBack = (wx: number, wy: number, ww: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, -floorD / 2 + 0.29);
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.18, wh + 0.18, 0.12), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.14), windowSkyMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, wh, 0.18), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.08, 0.18), steelMat));
      scene.add(wg);
    };
    addWindowBack(-3.1, 3.25, 2.6, 0.95);
    addWindowBack(2.85, 3.25, 2.6, 0.95);

    // --- Safety-Yellow Floor Zones ---
    const rackLeftZone = createDashedZoneGroup(4.2, 1.9);
    rackLeftZone.position.set(-2.85, 0, -3.75);
    scene.add(rackLeftZone);

    const rackRightZone = createDashedZoneGroup(4.2, 1.9);
    rackRightZone.position.set(2.65, 0, -3.75);
    scene.add(rackRightZone);

    const arbitrajZone = createDashedZoneGroup(2.5, 2.2);
    arbitrajZone.position.set(-0.1, 0, 0.45);
    scene.add(arbitrajZone);

    const labExitZone = createDashedZoneGroup(2.7, 1.9, 0x38bdf8);
    labExitZone.position.set(0.0, 0, 3.95);
    scene.add(labExitZone);

    // --- 1. DOORWAY A: Left (`Kesishdan`) Incoming Portal + Emerald Conveyor ---
    const leftDoorFrame = new THREE.Group();
    leftDoorFrame.position.set(-floorW / 2 + 0.22, 0, 0.35);
    for (const dz of [-1.32, 1.32]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.65, 0.22), steelMat);
      jamb.position.set(0, 1.325, dz);
      jamb.castShadow = true;
      leftDoorFrame.add(jamb);
    }
    const leftHeaderBeam = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 2.86), hazardMat);
    leftHeaderBeam.position.set(0, 2.62, 0);
    leftHeaderBeam.castShadow = true;
    leftDoorFrame.add(leftHeaderBeam);

    // Dark recessed doorway interior backing
    const doorVoid = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.5, 2.42),
      new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.95 })
    );
    doorVoid.position.set(-0.14, 1.25, 0);
    leftDoorFrame.add(doorVoid);

    // Warm orange status beacon over Kesishdan door
    const kesishLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xe86a24, emissiveIntensity: 1.15 })
    );
    kesishLed.position.set(0.16, 2.86, 0);
    leftDoorFrame.add(kesishLed);
    scene.add(leftDoorFrame);

    // Incoming emerald conveyor from Kesishdan into hub
    const beltY = 0.72;
    const kesishBeltFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.86), steelMat);
    kesishBeltFrame.position.set(-4.85, beltY - 0.08, 0.35);
    kesishBeltFrame.castShadow = true;
    scene.add(kesishBeltFrame);
    const kesishBelt = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.05, 0.74), beltInMat);
    kesishBelt.position.set(-4.85, beltY, 0.35);
    kesishBelt.receiveShadow = true;
    scene.add(kesishBelt);
    for (const lx of [-5.7, -3.9]) {
      for (const lz of [0.02, 0.68]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, beltY - 0.1, 0.09), gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, lz);
        scene.add(leg);
      }
    }

    // --- 2. DOORWAY B: Right (`Maydalash`) Two-Way Portal Gantry ---
    const rightGantry = new THREE.Group();
    rightGantry.position.set(5.45, 0, -0.35);
    for (const dz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.55, 0.24), steelMat);
      post.position.set(0, 1.275, dz);
      post.castShadow = true;
      rightGantry.add(post);
    }
    const rightBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 2.65), steelMat);
    rightBeam.position.set(0, 2.55, 0);
    rightBeam.castShadow = true;
    rightGantry.add(rightBeam);
    const rightStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 2.45), hazardMat);
    rightStripe.position.set(0, 2.38, 0);
    rightGantry.add(rightStripe);

    // Dual directional LEDs (orange out to Maydalash, teal back in)
    const outLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xe86a24, emissiveIntensity: 1.1 })
    );
    outLed.position.set(-0.14, 2.74, -0.52);
    rightGantry.add(outLed);
    const inLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x5ef2e6, emissive: 0x2c7a7b, emissiveIntensity: 1.2 })
    );
    inLed.position.set(-0.14, 2.74, 0.52);
    rightGantry.add(inLed);
    scene.add(rightGantry);

    // Parallel two-way conveyors (z = -0.88 outbound dried -> Maydalash; z = +0.18 inbound powder/dup <- Maydalash)
    const addRightBelt = (zPos: number, mat: THREE.Material) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.74), steelMat);
      f.position.set(4.55, beltY - 0.08, zPos);
      f.castShadow = true;
      scene.add(f);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.05, 0.62), mat);
      b.position.set(4.55, beltY, zPos);
      b.receiveShadow = true;
      scene.add(b);
      for (const lx of [3.5, 5.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, beltY - 0.1, 0.66), gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, zPos);
        scene.add(leg);
      }
    };
    addRightBelt(-0.88, beltOutMat);
    addRightBelt(0.18, beltInMat);

    // --- 3. DOORWAY C: Front/Bottom (`Labga`) Clean Glass & Teal Passage ---
    const labPassage = new THREE.Group();
    labPassage.position.set(0.0, 0, 4.72);
    for (const lx of [-1.05, 1.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.85, 0.16), tealMat);
      post.position.set(lx, 0.925, 0);
      post.castShadow = true;
      labPassage.add(post);

      // Clean glass side wings
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.9), glassTealMat);
      wing.position.set(lx, 0.85, -0.45);
      labPassage.add(wing);
    }
    const labArch = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.2, 0.24), tealMat);
    labArch.position.set(0, 1.88, 0);
    labArch.castShadow = true;
    labPassage.add(labArch);

    const labBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.1, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x6fffe9, emissive: 0x2dd4bf, emissiveIntensity: 1.2 })
    );
    labBeacon.position.set(0, 2.02, 0);
    labPassage.add(labBeacon);
    scene.add(labPassage);

    // Clean stainless transfer conveyor straight into Labga passage
    const labConvFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 2.15), stainlessMat);
    labConvFrame.position.set(0.0, beltY - 0.08, 3.85);
    labConvFrame.castShadow = true;
    scene.add(labConvFrame);
    const labConvBelt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 2.15), beltLabMat);
    labConvBelt.position.set(0.0, beltY, 3.85);
    labConvBelt.receiveShadow = true;
    scene.add(labConvBelt);
    for (const lz of [3.0, 4.65]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.72, beltY - 0.1, 0.09), steelMat);
      leg.position.set(0.0, (beltY - 0.1) / 2, lz);
      scene.add(leg);
    }

    // --- 4. Two Large Expandable Oak-and-Cobalt Storage Racks ---
    const buildExpandableRack = (
      cx: number,
      cz: number,
      kind: 'archive' | 'duplicate'
    ): {
      slots: THREE.Group[];
      expansionTier: THREE.Group;
      expansionTopBar: THREE.Mesh;
    } => {
      const rg = new THREE.Group();
      rg.position.set(cx, 0, cz);
      const rw = 3.6;
      const rd = 1.02;
      const baseH = 2.65;

      const upGeo = new THREE.BoxGeometry(0.12, baseH, 0.12);
      for (const rx of [-rw / 2, 0, rw / 2]) {
        for (const rz of [-rd / 2, rd / 2]) {
          const up = new THREE.Mesh(upGeo, rackBlueMat);
          up.position.set(rx, baseH / 2, rz);
          up.castShadow = true;
          rg.add(up);
        }
      }

      const shelfHeights = [0.35, 1.05, 1.75, 2.48];
      const shelfGeo = new THREE.BoxGeometry(rw + 0.06, 0.085, rd - 0.02);
      shelfHeights.forEach((sy, idx) => {
        const shelf = new THREE.Mesh(shelfGeo, idx === shelfHeights.length - 1 ? rackBlueMat : oakMat);
        shelf.position.set(0, sy, 0);
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        rg.add(shelf);
      });

      const slots: THREE.Group[] = [];
      for (let tier = 0; tier < 3; tier++) {
        const sy = shelfHeights[tier] + 0.06;
        for (let col = 0; col < 6; col++) {
          const sx = -1.45 + col * 0.58;
          for (let row = 0; row < 2; row++) {
            const item =
              kind === 'archive'
                ? createHalfCoreSample(rockMat, cutFaceMat)
                : createDuplicateTray(stainlessMat, rockMat, rackBlueMat);
            item.position.set(sx, sy + (kind === 'archive' ? 0.06 : 0), row === 0 ? 0.2 : -0.2);
            if (kind === 'archive') item.rotation.y = Math.PI / 2;
            item.visible = false;
            rg.add(item);
            slots.push(item);
          }
        }
      }

      // Upper expansion shelf tier (revealed when shelfLevel >= 2)
      const expansionTier = new THREE.Group();
      for (const rx of [-rw / 2, 0, rw / 2]) {
        for (const rz of [-rd / 2, rd / 2]) {
          const ext = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), rackBlueMat);
          ext.position.set(rx, baseH + 0.38, rz);
          ext.castShadow = true;
          expansionTier.add(ext);
        }
      }
      const extShelf = new THREE.Mesh(shelfGeo, oakMat);
      extShelf.position.set(0, baseH + 0.56, 0);
      extShelf.castShadow = true;
      expansionTier.add(extShelf);
      for (let col = 0; col < 5; col++) {
        const sx = -1.25 + col * 0.62;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.26, 0.62),
          kind === 'archive' ? darkOakMat : stainlessMat
        );
        box.position.set(sx, baseH + 0.74, 0);
        box.castShadow = true;
        expansionTier.add(box);
      }
      expansionTier.visible = false;
      rg.add(expansionTier);

      // Level 3+ illuminated barcode header bar
      const expansionTopBar = new THREE.Mesh(
        new THREE.BoxGeometry(rw, 0.1, 0.16),
        new THREE.MeshStandardMaterial({
          color: 0xf7b724,
          emissive: 0xd97706,
          emissiveIntensity: 0.75,
        })
      );
      expansionTopBar.position.set(0, baseH + 0.96, rd / 2);
      expansionTopBar.visible = false;
      rg.add(expansionTopBar);

      scene.add(rg);
      return { slots, expansionTier, expansionTopBar };
    };

    const archiveRack = buildExpandableRack(-2.85, -3.85, 'archive');
    const duplicateRack = buildExpandableRack(2.65, -3.85, 'duplicate');

    // --- 5. Central ARBITRAJ Inspection Table (Clickable + Pulsing Amber Ring) ---
    const arbitrajGroup = new THREE.Group();
    arbitrajGroup.position.set(-0.1, 0, 0.45);
    arbitrajGroup.name = 'arbitraj-table';

    // Steel legs + heavy oak inspection tabletop
    const legGeo = new THREE.BoxGeometry(0.1, 0.84, 0.1);
    for (const tx of [-0.82, 0.82]) {
      for (const tz of [-0.52, 0.52]) {
        const leg = new THREE.Mesh(legGeo, gunmetalMat);
        leg.position.set(tx, 0.42, tz);
        leg.castShadow = true;
        arbitrajGroup.add(leg);
      }
    }
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.25), oakMat);
    tableTop.position.set(0, 0.88, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    arbitrajGroup.add(tableTop);

    // Overhead inspection magnifier/lamp arch
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), steelMat);
    archLeft.position.set(-0.78, 1.32, -0.45);
    arbitrajGroup.add(archLeft);
    const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), steelMat);
    archRight.position.set(0.78, 1.32, -0.45);
    arbitrajGroup.add(archRight);
    const lampHood = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.24), yellowMat);
    lampHood.position.set(0, 1.72, -0.42);
    lampHood.castShadow = true;
    arbitrajGroup.add(lampHood);

    // Comparison specimens on table: 1/2 core + duplicate tray + clipboard
    const inspectCore = createHalfCoreSample(rockMat, cutFaceMat);
    inspectCore.position.set(-0.42, 1.0, 0.05);
    arbitrajGroup.add(inspectCore);

    const inspectDup = createDuplicateTray(stainlessMat, rockMat, rackBlueMat);
    inspectDup.position.set(0.32, 0.94, 0.05);
    arbitrajGroup.add(inspectDup);

    const clipboard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.42), darkOakMat);
    clipboard.position.set(0.0, 0.96, 0.34);
    clipboard.rotation.y = -0.18;
    arbitrajGroup.add(clipboard);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.34), pouchMat);
    paper.position.set(0.0, 0.965, 0.34);
    paper.rotation.y = -0.18;
    arbitrajGroup.add(paper);

    // Glowing pulsing amber alert ring around the Arbitraj inspection table
    const alertRingMat = new THREE.MeshStandardMaterial({
      color: 0xffc83d,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.9,
      roughness: 0.25,
    });
    const alertRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.065, 10, 36), alertRingMat);
    alertRing.rotation.x = Math.PI / 2;
    alertRing.position.set(0, 0.06, 0);
    arbitrajGroup.add(alertRing);

    const arbitrajLight = new THREE.PointLight(0xffb833, 2.8, 5.4, 1.6);
    arbitrajLight.position.set(0, 1.48, 0.15);
    arbitrajGroup.add(arbitrajLight);

    // Invisible generous hit-volume for easy mobile tapping on the Arbitraj desk
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.9, 1.7),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.95, 0);
    arbitrajGroup.add(hitBox);

    scene.add(arbitrajGroup);

    // --- 6. Animated Yellow-Hardhat Workers Pushing Core/Pouch Carts ---
    const workerRoutes: { mode: 'archive' | 'maydalash' | 'lab'; pts: THREE.Vector3[] }[] = [
      {
        mode: 'archive',
        pts: [
          new THREE.Vector3(-3.35, 0, 0.45),
          new THREE.Vector3(-3.1, 0, -2.25),
          new THREE.Vector3(-1.85, 0, -2.25),
          new THREE.Vector3(-2.4, 0, 1.9),
        ],
      },
      {
        mode: 'lab',
        pts: [
          new THREE.Vector3(2.85, 0, 0.4),
          new THREE.Vector3(2.35, 0, 2.7),
          new THREE.Vector3(0.95, 0, 2.95),
          new THREE.Vector3(2.45, 0, -2.15),
        ],
      },
      {
        mode: 'maydalash',
        pts: [
          new THREE.Vector3(-3.2, 0, 1.95),
          new THREE.Vector3(2.9, 0, 1.95),
          new THREE.Vector3(2.95, 0, -0.95),
          new THREE.Vector3(-1.95, 0, -1.95),
        ],
      },
    ];

    const workers: CartWorkerActor[] = [];
    const syncWorkers = () => {
      const targetCount = Math.max(2, Math.min(6, propsRef.current.workerCount));
      while (workers.length < targetCount) {
        const idx = workers.length;
        const route = workerRoutes[idx % workerRoutes.length];
        const w = createCartPushingWorker(workerMats, route.pts, route.mode, (idx * 0.33) % 1);
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    // --- Conveyor Packets (Visualizing Live 3-Door Hub Flow) ---
    const packets: BeltPacket[] = [];
    const spawnBeltPacket = (door: 'kesish' | 'maydalashOut' | 'maydalashIn' | 'lab') => {
      if (door === 'kesish') {
        const mesh = createHalfCoreSample(rockMat, cutFaceMat);
        mesh.position.set(-5.85, beltY + 0.09, 0.35);
        scene.add(mesh);
        packets.push({ mesh, axis: 'x', dir: 1, pos: -5.85, end: -3.75 });
      } else if (door === 'maydalashOut') {
        const mesh = new THREE.Group();
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.36), orangeMat);
        crate.position.y = 0.12;
        crate.castShadow = true;
        mesh.add(crate);
        mesh.position.set(3.4, beltY + 0.03, -0.88);
        scene.add(mesh);
        packets.push({ mesh, axis: 'x', dir: 1, pos: 3.4, end: 5.75 });
      } else if (door === 'maydalashIn') {
        const mesh = createSealedPouch(pouchMat, tealMat, yellowMat);
        mesh.position.set(5.75, beltY + 0.03, 0.18);
        scene.add(mesh);
        packets.push({ mesh, axis: 'x', dir: -1, pos: 5.75, end: 3.4 });
      } else {
        const mesh = createSealedPouch(pouchMat, tealMat, yellowMat);
        mesh.position.set(0.0, beltY + 0.03, 2.88);
        scene.add(mesh);
        packets.push({ mesh, axis: 'z', dir: 1, pos: 2.88, end: 4.88 });
      }
    };
    spawnBeltPacket('kesish');
    spawnBeltPacket('maydalashOut');
    spawnBeltPacket('maydalashIn');
    spawnBeltPacket('lab');

    const disposeTransientGroup = (group: THREE.Group) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.geometry) {
          child.geometry.dispose();
        }
      });
    };

    // --- Golden Verification Burst Particles on Arbitraj ---
    const bursts: SparkBurst[] = [];
    const burstGeo = new THREE.OctahedronGeometry(0.075, 0);
    const burstMat = new THREE.MeshBasicMaterial({ color: 0xffdf6b });
    const spawnArbitrationBurst = () => {
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(burstGeo, burstMat);
        const angle = (i / 14) * Math.PI * 2;
        m.position.set(-0.1 + Math.cos(angle) * 0.4, 1.12, 0.45 + Math.sin(angle) * 0.4);
        scene.add(m);
        bursts.push({
          mesh: m,
          vel: new THREE.Vector3(Math.cos(angle) * 1.8, 2.1 + Math.random() * 1.4, Math.sin(angle) * 1.8),
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
        });
      }
    };

    // --- Pointer Tap Raycaster on Central Arbitraj Desk ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return;
      if (!propsRef.current.arbitrationPending) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(hitBox, false);
      if (hits.length > 0) {
        spawnArbitrationBurst();
        propsRef.current.onRunArbitration(e.clientX, e.clientY);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // --- Screen Projection & Badge Anchors (Diamond Layout — Zero Overlap on 390x844) ---
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const kesishDoorWorld = new THREE.Vector3(-5.65, 2.95, 0.35);
    const maydalashDoorWorld = new THREE.Vector3(5.35, 2.88, -0.35);
    const arbitrajWorld = new THREE.Vector3(-0.1, 2.25, 0.45);
    const labDoorWorld = new THREE.Vector3(0.0, 1.95, 4.95);

    // --- Main Animation Loop ---
    let prevTime = performance.now();
    let packetAcc = 0;
    let lastPulseNonce = propsRef.current.arbitrationPulseNonce;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        archiveCount: archCount,
        duplicateCount: dupCount,
        shelfLevel: sLvl,
        boostActive: boosted,
        arbitrationPending: arbReady,
        arbitrationPulseNonce: pulseNonce,
      } = propsRef.current;

      if (pulseNonce !== lastPulseNonce) {
        lastPulseNonce = pulseNonce;
        spawnArbitrationBurst();
      }

      const globalMult = boosted ? 2.0 : 1.0;

      syncWorkers();

      // Sync expandable racks with live state
      const visArchive = Math.min(archiveRack.slots.length, Math.max(3, archCount));
      for (let i = 0; i < archiveRack.slots.length; i++) {
        archiveRack.slots[i].visible = i < visArchive;
      }
      const visDup = Math.min(duplicateRack.slots.length, Math.max(2, dupCount));
      for (let i = 0; i < duplicateRack.slots.length; i++) {
        duplicateRack.slots[i].visible = i < visDup;
      }

      archiveRack.expansionTier.visible = sLvl >= 2;
      duplicateRack.expansionTier.visible = sLvl >= 2;
      archiveRack.expansionTopBar.visible = sLvl >= 3;
      duplicateRack.expansionTopBar.visible = sLvl >= 3;

      // Scroll 3-doorway conveyor belts
      beltTexIn.offset.x -= dt * 0.65 * globalMult;
      beltTexOut.offset.x -= dt * 0.65 * globalMult;
      beltTexLab.offset.x -= dt * 0.65 * globalMult;

      // Spawn periodic flow packets across the 3 doorways
      packetAcc += dt * globalMult;
      if (packetAcc >= 1.55) {
        packetAcc = 0;
        const choices: ('kesish' | 'maydalashOut' | 'maydalashIn' | 'lab')[] = [
          'kesish',
          'maydalashOut',
          'maydalashIn',
          'lab',
        ];
        const pick = choices[Math.floor((now / 1000) % choices.length)];
        if (packets.length < 8) spawnBeltPacket(pick);
      }

      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        pk.pos += pk.dir * dt * 0.95 * globalMult;
        if (pk.axis === 'x') pk.mesh.position.x = pk.pos;
        else pk.mesh.position.z = pk.pos;

        const done = pk.dir === 1 ? pk.pos >= pk.end : pk.pos <= pk.end;
        if (done) {
          scene.remove(pk.mesh);
          disposeTransientGroup(pk.mesh);
          packets.splice(i, 1);
        }
      }

      // Pulse Arbitraj amber alert ring when dispute/audit is ready
      alertRing.visible = arbReady;
      if (arbReady) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
        const scale = 0.97 + pulse * 0.08;
        alertRing.scale.set(scale, scale, 1);
        alertRingMat.emissiveIntensity = 1.1 + pulse * 1.2;
        arbitrajLight.intensity = 2.2 + pulse * 1.9;
      } else {
        arbitrajLight.intensity = 0.65;
      }

      // Update Cart-Pushing Workers smoothly along warehouse routes
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const a = w.waypoints[w.segIdx];
        const b = w.waypoints[(w.segIdx + 1) % w.waypoints.length];
        w.segT += dt * w.speed * globalMult;
        if (w.segT >= 1) {
          w.segT = 0;
          w.segIdx = (w.segIdx + 1) % w.waypoints.length;
        }
        w.group.position.lerpVectors(a, b, w.segT);
        w.group.lookAt(b.x, 0, b.z);
        const swing = Math.sin(now * 0.011 * globalMult + w.bobOffset) * 0.42;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.group.position.y = Math.abs(Math.sin(now * 0.011 * globalMult + w.bobOffset)) * 0.03;
        w.wheels.forEach((wh) => (wh.rotation.x += dt * 4.5 * globalMult));
      }

      // Update golden Arbitraj bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life += dt;
        const frac = b.life / b.maxLife;
        if (frac >= 1) {
          scene.remove(b.mesh);
          bursts.splice(i, 1);
          continue;
        }
        b.mesh.position.addScaledVector(b.vel, dt);
        b.vel.y -= 6.5 * dt;
        b.mesh.scale.setScalar(1 - frac * 0.7);
      }

      controls.update();
      renderer.render(scene, camera);

      if (kesishDoorLabelRef.current) {
        const p = projectToScreen(kesishDoorWorld);
        kesishDoorLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (maydalashDoorLabelRef.current) {
        const p = projectToScreen(maydalashDoorWorld);
        maydalashDoorLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (arbitrajLabelRef.current) {
        const p = projectToScreen(arbitrajWorld);
        arbitrajLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (labDoorLabelRef.current) {
        const p = projectToScreen(labDoorWorld);
        labDoorLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
    };

    rafId = requestAnimationFrame(animate);
    const handleResize = () => applyResponsiveCamera();
    window.addEventListener('resize', handleResize);

    // --- Full Three.js Disposal on Unmount ---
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
      geometries.add(burstGeo);
      materials.add(burstMat);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      concreteTex.dispose();
      beltTexIn.dispose();
      beltTexOut.dispose();
      beltTexLab.dispose();
      hazardTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleArbitrajBadgeClick = () => {
    if (!arbitrationPending || !arbitrajLabelRef.current) return;
    const rect = arbitrajLabelRef.current.getBoundingClientRect();
    onRunArbitration(rect.left + rect.width / 2, rect.top);
  };

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* 3 Connected Doorway Badges + Clickable Central Arbitraj Badge */}
      <div
        ref={kesishDoorLabelRef}
        id="badge-ombor-kesish"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-orange-300/60 bg-[#23170e]/85 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-orange-100 shadow-lg backdrop-blur-md sm:px-2.5 sm:text-[11px]"
        style={{ willChange: 'transform' }}
      >
        ← Kesishdan
      </div>

      <button
        ref={arbitrajLabelRef}
        id="badge-ombor-arbitraj"
        type="button"
        onClick={handleArbitrajBadgeClick}
        className={`fixed left-0 top-0 z-10 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide shadow-lg backdrop-blur-md transition sm:text-[11px] ${
          arbitrationPending
            ? 'pointer-events-auto cursor-pointer border border-amber-200 bg-amber-600/90 text-amber-50 shadow-[0_0_16px_rgba(245,184,46,0.7)] hover:scale-105'
            : 'pointer-events-none border border-amber-300/45 bg-[#1a1510]/80 text-amber-100/85'
        }`}
        style={{ willChange: 'transform' }}
      >
        {arbitrationPending ? '⚖ Arbitraj!' : 'Arbitraj'}
      </button>

      <div
        ref={maydalashDoorLabelRef}
        id="badge-ombor-maydalash"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-sky-300/55 bg-[#131b24]/85 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-100 shadow-lg backdrop-blur-md sm:px-2.5 sm:text-[11px]"
        style={{ willChange: 'transform' }}
      >
        Maydalash ⇄
      </div>

      <div
        ref={labDoorLabelRef}
        id="badge-ombor-lab"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-teal-300/65 bg-[#0e2224]/88 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-teal-100 shadow-lg backdrop-blur-md sm:text-[11px]"
        style={{ willChange: 'transform' }}
      >
        Labga ↓
      </div>
    </div>
  );
}
