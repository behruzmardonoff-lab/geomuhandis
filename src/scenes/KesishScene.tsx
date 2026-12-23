import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface KesishSceneProps {
  sawLevel: number;
  ovenLevel: number;
  workerCount: number;
  boostActive: boolean;
  halfCoresStored: number;
  onHalfCoreStored: () => void;
  onCrateDelivered: (screenX: number, screenY: number) => void;
  onSawCut?: () => void;
}

interface WorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedCore: THREE.Mesh;
  phase: 'toPallet' | 'picking' | 'toConveyor' | 'placing' | 'returning';
  t: number;
  speed: number;
  bobOffset: number;
  palletPos: THREE.Vector3;
  dropPos: THREE.Vector3;
}

interface RawCoreEntity {
  mesh: THREE.Group;
  x: number;
  active: boolean;
}

interface HalfArchiveEntity {
  mesh: THREE.Group;
  z: number;
}

interface HalfOvenEntity {
  mesh: THREE.Group;
  x: number;
  stage: 'toOven' | 'insideOven' | 'exiting';
  ovenTimer: number;
}

interface DriedCrateEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  kind: 'spark' | 'water' | 'steam';
}

function createConcreteTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base medium-warm concrete
  ctx.fillStyle = '#8c8f91';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile tonal variation (4x4 grid)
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

  // Deterministic grain speckles
  let seed = 4219;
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

  // Darker tile seams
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

  // Subtle belt ribs
  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = '#246f45';
    ctx.fillRect(x, 0, 8, h);
    ctx.fillStyle = '#38a166';
    ctx.fillRect(x + 8, 0, 4, h);
  }

  // Faint center chevron arrow showing flow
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

function createRockTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b9196';
  ctx.fillRect(0, 0, w, h);

  // Geological strata bands
  const bands = [
    { y: 18, h: 10, c: '#747a80' },
    { y: 42, h: 5, c: '#b8b09c' }, // quartz vein
    { y: 66, h: 14, c: '#6f757b' },
    { y: 94, h: 6, c: '#a89268' }, // faint mineral seam
  ];
  for (const b of bands) {
    ctx.fillStyle = b.c;
    ctx.fillRect(0, b.y, w, b.h);
  }

  let seed = 9183;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(240,238,230,0.16)' : 'rgba(40,45,50,0.18)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDashedZoneGroup(
  width: number,
  depth: number,
  color = 0xf5b82e
): THREE.Group {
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
    const count = Math.floor((width + gap) / (dashLen + gap));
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
    const count = Math.floor((depth + gap) / (dashLen + gap));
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

function createSawBladeGeometry(radius: number, teeth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const innerR = radius * 0.88;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.45) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.72) / teeth) * Math.PI * 2;
    const x0 = Math.cos(a0) * innerR;
    const y0 = Math.sin(a0) * innerR;
    const x1 = Math.cos(a1) * radius;
    const y1 = Math.sin(a1) * radius;
    const x2 = Math.cos(a2) * innerR;
    const y2 = Math.sin(a2) * innerR;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);
    shape.lineTo(x1, y1);
    shape.lineTo(x2, y2);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.2, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: false,
  });
  geo.center();
  return geo;
}

function createWholeCoreMesh(rockMat: THREE.Material, endMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.62, 12), [
    rockMat,
    endMat,
    endMat,
  ]);
  cyl.rotation.z = Math.PI / 2;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  g.add(cyl);
  return g;
}

function createHalfCoreMesh(
  rockMat: THREE.Material,
  cutFaceMat: THREE.Material,
  length = 0.56
): THREE.Group {
  const g = new THREE.Group();
  const radius = 0.14;
  // Curved shell of half-cylinder
  const halfGeo = new THREE.CylinderGeometry(radius, radius, length, 10, 1, false, 0, Math.PI);
  const halfMesh = new THREE.Mesh(halfGeo, rockMat);
  halfMesh.rotation.z = Math.PI / 2;
  halfMesh.rotation.x = Math.PI;
  halfMesh.castShadow = true;
  halfMesh.receiveShadow = true;
  g.add(halfMesh);

  // Flat crystalline cut face on top/inside
  const planeGeo = new THREE.PlaneGeometry(length, radius * 2);
  const face = new THREE.Mesh(planeGeo, cutFaceMat);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.002;
  face.receiveShadow = true;
  g.add(face);
  return g;
}

function createWorkerActor(
  mats: {
    helmet: THREE.Material;
    skin: THREE.Material;
    overalls: THREE.Material;
    shirt: THREE.Material;
    boots: THREE.Material;
    rock: THREE.Material;
  },
  palletPos: THREE.Vector3,
  dropPos: THREE.Vector3,
  initialPhaseT: number
): WorkerActor {
  const group = new THREE.Group();

  // Torso (denim overalls)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.24, 6, 10), mats.overalls);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  // Hi-vis / cream shirt shoulders
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), mats.shirt);
  shoulders.position.y = 0.67;
  shoulders.castShadow = true;
  group.add(shoulders);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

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

  // Carried rock core (shown during walk to conveyor)
  const carriedCore = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.48, 10), mats.rock);
  carriedCore.rotation.z = Math.PI / 2;
  carriedCore.position.set(0, 0.62, 0.28);
  carriedCore.castShadow = true;
  carriedCore.visible = false;
  group.add(carriedCore);

  group.position.copy(palletPos).lerp(dropPos, initialPhaseT);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    carriedCore,
    phase: initialPhaseT > 0.5 ? 'toConveyor' : 'toPallet',
    t: initialPhaseT,
    speed: 1.45 + Math.random() * 0.25,
    bobOffset: Math.random() * Math.PI * 2,
    palletPos: palletPos.clone(),
    dropPos: dropPos.clone(),
  };
}

function createForklift(
  yellowMat: THREE.Material,
  darkMat: THREE.Material,
  wheelMat: THREE.Material,
  skinMat: THREE.Material,
  helmetMat: THREE.Material,
  overallsMat: THREE.Material,
  driedCrateMat: THREE.Material
): { group: THREE.Group; carriedCrate: THREE.Mesh; forks: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();

  // Chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 1.04), yellowMat);
  body.position.set(0, 0.36, -0.1);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Counterweight rear bumper
  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 0.28), darkMat);
  rear.position.set(0, 0.32, -0.6);
  rear.castShadow = true;
  g.add(rear);

  // Roll cage pillars
  const pillarGeo = new THREE.BoxGeometry(0.055, 0.78, 0.055);
  const corners: [number, number][] = [
    [-0.31, -0.42],
    [0.31, -0.42],
    [-0.31, 0.28],
    [0.31, 0.28],
  ];
  for (const [cx, cz] of corners) {
    const p = new THREE.Mesh(pillarGeo, darkMat);
    p.position.set(cx, 0.94, cz);
    p.castShadow = true;
    g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.8), darkMat);
  roof.position.set(0, 1.33, -0.07);
  roof.castShadow = true;
  g.add(roof);

  // Tiny driver inside
  const dTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.16, 4, 8), overallsMat);
  dTorso.position.set(0, 0.74, -0.16);
  g.add(dTorso);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), skinMat);
  dHead.position.set(0, 0.97, -0.16);
  g.add(dHead);
  const dHat = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  dHat.position.set(0, 1.0, -0.16);
  g.add(dHat);

  // Beacon light on roof
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 0.09, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffa62b,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  beacon.position.set(0, 1.4, -0.25);
  g.add(beacon);

  // Mast
  const mastGeo = new THREE.BoxGeometry(0.08, 1.15, 0.09);
  const mLeft = new THREE.Mesh(mastGeo, darkMat);
  mLeft.position.set(-0.24, 0.68, 0.46);
  mLeft.castShadow = true;
  g.add(mLeft);
  const mRight = new THREE.Mesh(mastGeo, darkMat);
  mRight.position.set(0.24, 0.68, 0.46);
  mRight.castShadow = true;
  g.add(mRight);

  // Forks
  const forks = new THREE.Group();
  forks.position.set(0, 0.19, 0.48);
  const forkGeo = new THREE.BoxGeometry(0.1, 0.045, 0.66);
  const fL = new THREE.Mesh(forkGeo, darkMat);
  fL.position.set(-0.2, 0, 0.3);
  fL.castShadow = true;
  forks.add(fL);
  const fR = new THREE.Mesh(forkGeo, darkMat);
  fR.position.set(0.2, 0, 0.3);
  fR.castShadow = true;
  forks.add(fR);
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.05), darkMat);
  carriage.position.set(0, 0.1, 0.02);
  forks.add(carriage);

  // Carried dried crate on forks
  const carriedCrate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.56), driedCrateMat);
  carriedCrate.position.set(0, 0.21, 0.34);
  carriedCrate.castShadow = true;
  carriedCrate.visible = false;
  forks.add(carriedCrate);

  g.add(forks);

  // Wheels
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wPositions: [number, number, number][] = [
    [-0.4, 0.175, 0.26],
    [0.4, 0.175, 0.26],
    [-0.4, 0.175, -0.44],
    [0.4, 0.175, -0.44],
  ];
  for (const [wx, wy, wz] of wPositions) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  return { group: g, carriedCrate, forks, wheels };
}

export function KesishScene({
  sawLevel,
  ovenLevel,
  workerCount,
  boostActive,
  halfCoresStored,
  onHalfCoreStored,
  onCrateDelivered,
  onSawCut,
}: KesishSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sawLabelRef = useRef<HTMLDivElement>(null);
  const ovenLabelRef = useRef<HTMLDivElement>(null);

  // Keep latest reactive props in refs so the 60fps Three.js loop never restarts
  const propsRef = useRef({
    sawLevel,
    ovenLevel,
    workerCount,
    boostActive,
    halfCoresStored,
    onHalfCoreStored,
    onCrateDelivered,
    onSawCut,
  });
  propsRef.current = {
    sawLevel,
    ovenLevel,
    workerCount,
    boostActive,
    halfCoresStored,
    onHalfCoreStored,
    onCrateDelivered,
    onSawCut,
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
    controls.maxDistance = 54;
    controls.target.set(0.0, 0.9, 0.0);

    const applyResponsiveCamera = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      // Portrait 9:16 pulls back enough to frame both left and right cutaway walls with slate margins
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

    // --- Lighting (warm, bright, soft slate shadows — never harsh black) ---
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

    // Soft cool sky fill light from the back-left window side
    const rimLight = new THREE.DirectionalLight(0xa3d4f5, 0.6);
    rimLight.position.set(-10, 7.5, -6);
    scene.add(rimLight);

    // --- Procedural Textures ---
    const concreteTex = createConcreteTexture();
    const beltTexMain = createBeltTexture();
    const beltTexSide = createBeltTexture();
    beltTexSide.repeat.set(2.2, 1);
    const hazardTex = createHazardStripeTexture();
    const rockTex = createRockTexture();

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
      color: 0x485361,
      roughness: 0.54,
      metalness: 0.28,
    });
    const windowSkyMat = new THREE.MeshStandardMaterial({
      color: 0x7ec4ef,
      emissive: 0x5ab0e6,
      emissiveIntensity: 0.62,
      roughness: 0.18,
      metalness: 0.04,
    });
    const sawYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf7b724,
      roughness: 0.38,
      metalness: 0.12,
    });
    const bladeMetalMat = new THREE.MeshStandardMaterial({
      color: 0xe3e9f0,
      roughness: 0.28,
      metalness: 0.48,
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
    const ovenOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xe86a24,
      roughness: 0.52,
      metalness: 0.14,
    });
    const ovenGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffae34,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.55,
      roughness: 0.35,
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
      map: rockTex,
      roughness: 0.92,
      metalness: 0.04,
    });
    const rockEndMat = new THREE.MeshStandardMaterial({
      color: 0x858b91,
      roughness: 0.9,
    });
    const cutFaceMat = new THREE.MeshStandardMaterial({
      color: 0xd0c9b9,
      roughness: 0.6,
      metalness: 0.05,
    });
    const driedCrateMat = new THREE.MeshStandardMaterial({
      color: 0xcf9050,
      roughness: 0.72,
      metalness: 0.04,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.62,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x9ad3f5,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.08,
    });

    const workerMats = {
      helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x327cd0, roughness: 0.74 }),
      shirt: new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.8 }),
      boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
      rock: rockMat,
    };

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x353c45, roughness: 0.88 });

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

    // Subtle steel bottom bevel lip
    const baseLip = new THREE.Mesh(new THREE.BoxGeometry(floorW + 0.18, 0.12, floorD + 0.18), gunmetalMat);
    baseLip.position.set(0, -0.62, 0);
    scene.add(baseLip);

    // --- Cutaway Back Walls & Steel Beams ---
    const wallH = 4.15;
    const wallT = 0.28;

    // Back Wall (z = -floorD / 2)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(floorW, wallH, wallT), wallMat);
    backWall.position.set(0, wallH / 2, -floorD / 2 + wallT / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);

    // Left Wall (x = -floorW / 2)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, floorD), wallMat);
    leftWall.position.set(-floorW / 2 + wallT / 2, wallH / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);

    // Baseboard trim
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.28, 0.34), wallTrimMat);
    backBaseboard.position.set(0, 0.14, -floorD / 2 + 0.17);
    scene.add(backBaseboard);

    const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, floorD), wallTrimMat);
    leftBaseboard.position.set(-floorW / 2 + 0.17, 0.14, 0);
    scene.add(leftBaseboard);

    // Dark steel top cap beams & vertical columns
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(floorW + 0.1, 0.2, 0.38), steelMat);
    backCap.position.set(0, wallH + 0.08, -floorD / 2 + 0.15);
    backCap.castShadow = true;
    scene.add(backCap);

    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, floorD + 0.1), steelMat);
    leftCap.position.set(-floorW / 2 + 0.15, wallH + 0.08, 0);
    leftCap.castShadow = true;
    scene.add(leftCap);

    for (const bx of [-6.08, -2.5, 1.5, 6.08]) {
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

    // Helper: sunlit sky-blue industrial window
    const addWindowBack = (wx: number, wy: number, ww: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, -floorD / 2 + 0.29);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, wh + 0.2, 0.12), steelMat);
      wg.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.14), windowSkyMat);
      wg.add(pane);

      // Mullions
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, wh, 0.18), steelMat);
      wg.add(vBar);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.08, 0.18), steelMat);
      wg.add(hBar);

      // Sunlit sill
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.28, 0.08, 0.24), wallTrimMat);
      sill.position.set(0, -wh / 2 - 0.1, 0.06);
      wg.add(sill);

      scene.add(wg);
    };
    addWindowBack(-4.25, 2.75, 2.1, 1.35);
    addWindowBack(3.75, 2.75, 2.4, 1.35);

    const addWindowLeft = (wz: number, wy: number, wd: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(-floorW / 2 + 0.29, wy, wz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, wh + 0.2, wd + 0.2), steelMat);
      wg.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.14, wh, wd), windowSkyMat);
      wg.add(pane);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, wh, 0.08), steelMat);
      wg.add(vBar);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, wd), steelMat);
      wg.add(hBar);
      scene.add(wg);
    };
    addWindowLeft(-0.1, 2.8, 2.4, 1.2);
    addWindowLeft(3.4, 2.8, 1.7, 1.2);

    // Subtle overhead steel pipe along back wall for workshop atmosphere
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 11.8, 8), gunmetalMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 3.82, -floorD / 2 + 0.44);
    scene.add(pipe);

    // Wall electrical cabinet near saw zone
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.24), wallTrimMat);
    cabinet.position.set(-2.55, 1.55, -floorD / 2 + 0.4);
    cabinet.castShadow = true;
    scene.add(cabinet);
    const ledGreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x35e07f, emissive: 0x22c55e, emissiveIntensity: 1.1 })
    );
    ledGreen.position.set(-2.72, 1.82, -floorD / 2 + 0.53);
    scene.add(ledGreen);

    // --- Floor Safety Zones (vibrant safety-yellow dashed lines) ---
    const rawZone = createDashedZoneGroup(2.6, 3.2);
    rawZone.position.set(-4.05, 0, 1.35);
    scene.add(rawZone);

    const sawZone = createDashedZoneGroup(2.2, 2.0);
    sawZone.position.set(-0.55, 0, -0.35);
    scene.add(sawZone);

    const ovenZone = createDashedZoneGroup(2.65, 2.45);
    ovenZone.position.set(2.35, 0, -0.35);
    scene.add(ovenZone);

    const dockZone = createDashedZoneGroup(2.9, 1.9);
    dockZone.position.set(-0.1, 0, 3.35);
    scene.add(dockZone);

    // Exit Dock floor hazard strip + safety bollards
    const dockStrip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.025, 0.24), hazardMat);
    dockStrip.position.set(-0.1, 0.015, 4.18);
    dockStrip.receiveShadow = true;
    scene.add(dockStrip);

    const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.65, 10);
    for (const bx of [-1.4, 1.2]) {
      const b = new THREE.Mesh(bollardGeo, sawYellowMat);
      b.position.set(bx, 0.325, 4.0);
      b.castShadow = true;
      scene.add(b);
      const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.12, 10), gunmetalMat);
      bCap.position.set(bx, 0.55, 4.0);
      scene.add(bCap);
    }

    // Small exit sign arch pillar at front-right corner of dock
    const dockCrateRef1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), driedCrateMat);
    dockCrateRef1.position.set(-0.85, 0.21, 3.65);
    dockCrateRef1.castShadow = true;
    dockCrateRef1.receiveShadow = true;
    scene.add(dockCrateRef1);

    // --- 1. Kirish / Kern Zaxirasi (Raw Core Pallets) ---
    const palletA = createPallet(oakMat, darkOakMat);
    palletA.position.set(-4.1, 0, 0.65);
    scene.add(palletA);

    const palletB = createPallet(oakMat, darkOakMat);
    palletB.position.set(-4.1, 0, 2.05);
    scene.add(palletB);

    // Visual stacked granite rock cores on pallets
    const fillPalletWithCores = (center: THREE.Vector3) => {
      const rows = [
        { count: 4, y: 0.29 },
        { count: 3, y: 0.5 },
        { count: 2, y: 0.71 },
      ];
      rows.forEach((row) => {
        for (let i = 0; i < row.count; i++) {
          const core = createWholeCoreMesh(rockMat, rockEndMat);
          const zOffset = (i - (row.count - 1) / 2) * 0.27;
          core.position.set(center.x + (Math.random() - 0.5) * 0.04, row.y, center.z + zOffset);
          core.scale.set(1.25, 0.9, 0.9);
          scene.add(core);
        }
      });
    };
    fillPalletWithCores(new THREE.Vector3(-4.1, 0, 0.65));
    fillPalletWithCores(new THREE.Vector3(-4.1, 0, 2.05));

    // --- 2. Emerald-Green Conveyors ---
    const beltY = 0.78;
    const convZ = -0.35;

    // Main conveyor (input -> saw -> oven -> exit)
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

      // Steel support legs
      const legGeo = new THREE.BoxGeometry(0.1, beltY - 0.1, 0.1);
      const legPositionsX = len > 2.2 ? [xStart + 0.2, cx, xEnd - 0.2] : [xStart + 0.2, xEnd - 0.2];
      for (const lx of legPositionsX) {
        for (const lz of [zCenter - widthZ / 2, zCenter + widthZ / 2]) {
          const leg = new THREE.Mesh(legGeo, gunmetalMat);
          leg.position.set(lx, (beltY - 0.1) / 2, lz);
          leg.castShadow = true;
          scene.add(leg);
        }
      }
    };

    // Main input & saw-to-oven belt
    addConveyorSegment(-2.45, 1.55, convZ, 0.76, conveyorGreenMat);
    // Exit belt from oven to loading pallet
    addConveyorSegment(3.15, 4.45, convZ, 0.76, conveyorGreenMat);

    // Side conveyor from Saw back to 1/2 Archive Rack
    const sideLen = 2.65;
    const sideX = -0.55;
    const sideZCenter = -2.02;
    const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, sideLen), steelMat);
    sideFrame.position.set(sideX, beltY - 0.08, sideZCenter);
    sideFrame.castShadow = true;
    sideFrame.receiveShadow = true;
    scene.add(sideFrame);

    const sideBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, sideLen), conveyorSideGreenMat);
    sideBeltMesh.position.set(sideX, beltY, sideZCenter);
    // Rotate UVs by rotating geometry? Simpler: repeat texture along Y!
    beltTexSide.rotation = Math.PI / 2;
    beltTexSide.center.set(0.5, 0.5);
    sideBeltMesh.receiveShadow = true;
    scene.add(sideBeltMesh);

    const sideLegGeo = new THREE.BoxGeometry(0.09, beltY - 0.1, 0.09);
    for (const lz of [-1.2, -3.15]) {
      for (const lx of [sideX - 0.28, sideX + 0.28]) {
        const leg = new THREE.Mesh(sideLegGeo, gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, lz);
        leg.castShadow = true;
        scene.add(leg);
      }
    }

    // Exit Pallet holding dried crates
    const exitPallet = createPallet(oakMat, darkOakMat);
    exitPallet.position.set(4.55, 0, 1.05);
    scene.add(exitPallet);

    // Small steel slide chute from exit belt to exit pallet
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.95), gunmetalMat);
    chute.position.set(4.45, 0.58, 0.35);
    chute.rotation.x = 0.42;
    chute.castShadow = true;
    scene.add(chute);

    // --- 3. Arralash (Spinning Yellow & Gunmetal Diamond Saw) ---
    const sawGroup = new THREE.Group();
    sawGroup.position.set(-0.55, 0, convZ);

    // Sturdy slim steel arch frame straddling belt
    const sawLegGeo = new THREE.BoxGeometry(0.14, 1.88, 0.14);
    for (const sz of [-0.56, 0.56]) {
      const post = new THREE.Mesh(sawLegGeo, steelMat);
      post.position.set(0, 0.94, sz);
      post.castShadow = true;
      sawGroup.add(post);
    }

    // Steel top crossbar holding the cutaway saw guard
    const sawCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 1.28), steelMat);
    sawCrossbar.position.set(0, 1.9, 0);
    sawCrossbar.castShadow = true;
    sawGroup.add(sawCrossbar);

    // Sleek yellow cutaway half-hood behind/above the spinning blade so teeth shine through!
    const sawHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.34, 16, 1, false, -0.15, Math.PI + 0.3),
      sawYellowMat
    );
    sawHood.rotation.z = Math.PI / 2;
    sawHood.rotation.y = Math.PI / 2;
    sawHood.position.set(0, 1.26, -0.12);
    sawHood.castShadow = true;
    sawHood.receiveShadow = true;
    sawGroup.add(sawHood);

    // Compact yellow warning cap strip on top of crossbar
    const sawStripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 1.18), hazardMat);
    sawStripe.position.set(0, 1.99, 0);
    sawGroup.add(sawStripe);

    // Side steel motor cylinder behind the blade
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 12), gunmetalMat);
    motor.rotation.x = Math.PI / 2;
    motor.position.set(0, 1.44, -0.74);
    motor.castShadow = true;
    sawGroup.add(motor);

    // Clear safety splash guard facing camera (subtle so blade remains crystal clear)
    const splashGuard = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.03), glassMat);
    splashGuard.position.set(0, 1.18, 0.52);
    sawGroup.add(splashGuard);

    // Larger gleaming spinning toothed diamond saw blade
    const sawBladeGeo = createSawBladeGeometry(0.64, 22);
    const sawBlade = new THREE.Mesh(sawBladeGeo, bladeMetalMat);
    sawBlade.position.set(0, 1.22, 0.02);
    sawBlade.castShadow = true;
    sawGroup.add(sawBlade);

    // Hub nut on blade
    const sawHub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), sawYellowMat);
    sawHub.rotation.x = Math.PI / 2;
    sawHub.position.set(0, 1.22, 0.02);
    sawGroup.add(sawHub);

    scene.add(sawGroup);

    // --- 4. Oak-and-Blue Kern Ombori (1/2) Rack ---
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-0.55, 0, -4.08);
    const rackW = 2.7;
    const rackD = 0.92;
    const rackH = 2.55;

    // Blue steel uprights
    const upGeo = new THREE.BoxGeometry(0.11, rackH, 0.11);
    for (const rx of [-rackW / 2, rackW / 2]) {
      for (const rz of [-rackD / 2, rackD / 2]) {
        const up = new THREE.Mesh(upGeo, rackBlueMat);
        up.position.set(rx, rackH / 2, rz);
        up.castShadow = true;
        rackGroup.add(up);
      }
    }

    // Oak shelves (3 tiers)
    const shelfHeights = [0.35, 1.05, 1.75, 2.42];
    const shelfGeo = new THREE.BoxGeometry(rackW + 0.04, 0.08, rackD - 0.02);
    shelfHeights.forEach((sy, idx) => {
      const shelf = new THREE.Mesh(shelfGeo, idx === shelfHeights.length - 1 ? rackBlueMat : oakMat);
      shelf.position.set(0, sy, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      rackGroup.add(shelf);
    });

    // Dynamic stacked 1/2 core trays that visibly grow as halfCoresStored increases!
    const rackSlots: THREE.Group[] = [];
    for (let tier = 0; tier < 3; tier++) {
      const sy = shelfHeights[tier] + 0.12;
      for (let col = 0; col < 5; col++) {
        const sx = -1.02 + col * 0.51;
        for (let row = 0; row < 2; row++) {
          const half = createHalfCoreMesh(rockMat, cutFaceMat, 0.44);
          half.position.set(sx, sy + row * 0.145, (row === 0 ? 0.08 : -0.06));
          half.rotation.y = Math.PI / 2;
          half.visible = false;
          rackGroup.add(half);
          rackSlots.push(half);
        }
      }
    }
    scene.add(rackGroup);

    // --- 5. Quritish (105°C Matte-Orange Industrial Oven) ---
    const ovenGroup = new THREE.Group();
    ovenGroup.position.set(2.35, 0, convZ);

    // Steel support base legs
    const oBaseGeo = new THREE.BoxGeometry(1.72, 0.65, 1.48);
    const oBase = new THREE.Mesh(oBaseGeo, gunmetalMat);
    oBase.position.set(0, 0.325, 0);
    oBase.castShadow = true;
    oBase.receiveShadow = true;
    ovenGroup.add(oBase);

    // Main matte-orange chamber
    const oBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.45, 1.66), ovenOrangeMat);
    oBody.position.set(0, 1.38, 0);
    oBody.castShadow = true;
    oBody.receiveShadow = true;
    ovenGroup.add(oBody);

    // Dark recessed steel rim
    const oTopRim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 1.76), gunmetalMat);
    oTopRim.position.set(0, 2.13, 0);
    oTopRim.castShadow = true;
    ovenGroup.add(oTopRim);

    // Glowing amber interior viewing slot (front-facing toward camera)
    const oWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.12), gunmetalMat);
    oWindowFrame.position.set(0, 1.24, 0.82);
    ovenGroup.add(oWindowFrame);

    const oGlowPane = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.42, 0.08), ovenGlowMat);
    oGlowPane.position.set(0, 1.24, 0.85);
    ovenGroup.add(oGlowPane);

    // Glowing oven tunnel mouth facing -X (input) & +X (exit)
    const mouthGeo = new THREE.BoxGeometry(0.1, 0.44, 0.88);
    const mouthIn = new THREE.Mesh(mouthGeo, ovenGlowMat);
    mouthIn.position.set(-0.92, 0.96, 0);
    ovenGroup.add(mouthIn);
    const mouthOut = new THREE.Mesh(mouthGeo, ovenGlowMat);
    mouthOut.position.set(0.92, 0.96, 0);
    ovenGroup.add(mouthOut);

    // Subtle control panel + yellow hazard bar
    const oCtrl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.1), steelMat);
    oCtrl.position.set(0.66, 1.78, 0.84);
    ovenGroup.add(oCtrl);
    const oLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xffc857, emissive: 0xff9f1c, emissiveIntensity: 1.4 })
    );
    oLed.position.set(0.66, 1.84, 0.89);
    ovenGroup.add(oLed);

    // Exhaust chimney stack
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 1.35, 10), gunmetalMat);
    chimney.position.set(-0.35, 2.82, -0.25);
    chimney.castShadow = true;
    ovenGroup.add(chimney);

    const chimneyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), steelMat);
    chimneyCap.position.set(-0.35, 3.62, -0.25);
    ovenGroup.add(chimneyCap);

    // Warm glowing PointLight from oven interior
    const ovenLight = new THREE.PointLight(0xff9f2e, 3.2, 6.4, 1.5);
    ovenLight.position.set(0, 1.25, 1.3);
    ovenGroup.add(ovenLight);

    scene.add(ovenGroup);

    // --- 6. Mini Forklift ---
    const forklift = createForklift(
      sawYellowMat,
      gunmetalMat,
      wheelMat,
      workerMats.skin,
      workerMats.helmet,
      workerMats.overalls,
      driedCrateMat
    );
    forklift.group.position.set(4.15, 0, 2.45);
    forklift.group.rotation.y = Math.PI;
    scene.add(forklift.group);

    // --- Dynamic Simulation Collections ---
    const workers: WorkerActor[] = [];
    const syncWorkers = () => {
      const targetCount = Math.max(2, Math.min(6, propsRef.current.workerCount));
      while (workers.length < targetCount) {
        const idx = workers.length;
        const palletPos = new THREE.Vector3(-3.35, 0, idx % 2 === 0 ? 0.82 : 1.98);
        const dropPos = new THREE.Vector3(-2.35, 0, idx % 2 === 0 ? 0.28 : 0.34);
        const w = createWorkerActor(workerMats, palletPos, dropPos, (idx * 0.37) % 1);
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    const rawCores: RawCoreEntity[] = [];
    const archiveHalves: HalfArchiveEntity[] = [];
    const ovenHalves: HalfOvenEntity[] = [];
    const waitingCrates: DriedCrateEntity[] = [];
    const particles: Particle[] = [];

    // Seed initial pipeline items so the workshop feels immediately alive at frame 1!
    const seedInitialCore = (x: number) => {
      const mesh = createWholeCoreMesh(rockMat, rockEndMat);
      mesh.position.set(x, beltY + 0.145, convZ);
      scene.add(mesh);
      rawCores.push({ mesh, x, active: true });
    };
    seedInitialCore(-1.95);

    const seedInitialOvenHalf = (x: number) => {
      const mesh = createHalfCoreMesh(rockMat, cutFaceMat, 0.56);
      mesh.position.set(x, beltY + 0.08, convZ);
      scene.add(mesh);
      ovenHalves.push({ mesh, x, stage: 'toOven', ovenTimer: 0 });
    };
    seedInitialOvenHalf(0.55);

    // Pre-populate 1 waiting dried crate so forklift acts immediately
    const addWaitingCrate = () => {
      if (waitingCrates.length >= 6) return;
      const idx = waitingCrates.length;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.52), driedCrateMat);
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const pos = new THREE.Vector3(4.28 + col * 0.56, 0.34 + row * 0.36, 1.05);
      crate.position.copy(pos);
      crate.castShadow = true;
      crate.receiveShadow = true;
      scene.add(crate);
      waitingCrates.push({ mesh: crate, pos });
    };
    addWaitingCrate();

    // Shared particle geometries
    const sparkGeo = new THREE.OctahedronGeometry(0.05, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd15c });
    const waterGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x9ce2ff });
    const steamGeo = new THREE.IcosahedronGeometry(0.18, 0);
    const steamBaseMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      transparent: true,
      opacity: 0.72,
      roughness: 1,
    });

    const spawnCutBurst = () => {
      for (let i = 0; i < 8; i++) {
        const isWater = i % 2 === 0;
        const m = new THREE.Mesh(isWater ? waterGeo : sparkGeo, isWater ? waterMat : sparkMat);
        m.position.set(-0.55 + (Math.random() - 0.5) * 0.14, beltY + 0.25, convZ + (Math.random() - 0.5) * 0.18);
        scene.add(m);
        particles.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.9,
            1.6 + Math.random() * 1.8,
            (Math.random() - 0.5) * 1.8
          ),
          life: 0,
          maxLife: 0.35 + Math.random() * 0.22,
          kind: isWater ? 'water' : 'spark',
        });
      }
    };

    const spawnSteamPuff = () => {
      const m = new THREE.Mesh(steamGeo, steamBaseMat.clone());
      m.position.set(2.0 + (Math.random() - 0.5) * 0.18, 3.68, convZ - 0.25 + (Math.random() - 0.5) * 0.18);
      const s = 0.55 + Math.random() * 0.35;
      m.scale.setScalar(s);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.28, 0.95 + Math.random() * 0.35, -0.15 + Math.random() * 0.25),
        life: 0,
        maxLife: 1.9 + Math.random() * 0.6,
        kind: 'steam',
      });
    };

    // --- Forklift State Machine ---
    let flState: 'idle' | 'toDock' | 'delivering' | 'toPallet' = 'idle';
    let flTimer = 0;
    const palletStop = new THREE.Vector3(3.95, 0, 2.38);
    const dockStop = new THREE.Vector3(0.55, 0, 3.15);

    // Helper for projecting world coordinates -> viewport pixels
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const sawLabelWorld = new THREE.Vector3(-0.6, 2.34, convZ);
    const ovenLabelWorld = new THREE.Vector3(3.05, 4.85, convZ - 0.55);
    const dockPopupWorld = new THREE.Vector3(0.15, 1.55, 3.25);

    // --- Main Animation Loop ---
    let lastTime = performance.now();
    let steamAcc = 0;
    let rafId = 0;
    let prevTime = lastTime;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = (now - prevTime) / 1000;
      prevTime = now;
      const dt = Math.min(rawDt, 0.05);

      const { sawLevel: sLvl, ovenLevel: oLvl, boostActive: boosted, halfCoresStored: storedCount } =
        propsRef.current;

      const globalMult = boosted ? 2.0 : 1.0;
      const sawSpeed = (0.85 + (sLvl - 1) * 0.24) * globalMult;
      const ovenSpeed = (0.9 + (oLvl - 1) * 0.24) * globalMult;
      const beltSpeed = (0.95 + (sLvl - 1) * 0.14) * globalMult;

      // Keep worker count synced with `Ishchi +`
      syncWorkers();

      // Visually fill the oak-and-blue 1/2 Archive Rack
      const visibleRackCount = Math.min(rackSlots.length, Math.max(2, storedCount));
      for (let i = 0; i < rackSlots.length; i++) {
        rackSlots[i].visible = i < visibleRackCount;
      }

      // Spin diamond saw blade & pulse oven warm light
      sawBlade.rotation.z -= dt * (6.5 + sLvl * 1.4) * globalMult;
      ovenLight.intensity = (boosted ? 4.4 : 3.2) + Math.sin(now * 0.008) * 0.35;

      // Scroll conveyor belts
      beltTexMain.offset.x -= dt * 0.72 * beltSpeed;
      beltTexSide.offset.x -= dt * 0.55 * sawSpeed;

      // --- Update Workers (pick cores -> walk -> place on saw belt) ---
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
            w.phase = 'picking';
            w.t = 0;
          }
        } else if (w.phase === 'picking') {
          w.t += dt * wSpeed * 1.9;
          w.leftArm.rotation.x = -1.1;
          w.rightArm.rotation.x = -1.1;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          if (w.t >= 1) {
            w.carriedCore.visible = true;
            w.phase = 'toConveyor';
            w.t = 0;
          }
        } else if (w.phase === 'toConveyor') {
          w.t += dt * wSpeed * 0.75;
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
          if (w.t >= 0.45 && w.carriedCore.visible) {
            w.carriedCore.visible = false;
            // Spawn a whole core onto the emerald belt if not overcrowded
            if (rawCores.length < 5) {
              const core = createWholeCoreMesh(rockMat, rockEndMat);
              core.position.set(-2.3, beltY + 0.145, convZ + (Math.random() - 0.5) * 0.06);
              scene.add(core);
              rawCores.push({ mesh: core, x: -2.3, active: true });
            }
          }
          if (w.t >= 1) {
            w.phase = 'toPallet';
            w.t = 0;
          }
        }
      }

      // --- Update Whole Cores on Input Conveyor -> Split at Saw ---
      for (let i = rawCores.length - 1; i >= 0; i--) {
        const rc = rawCores[i];
        rc.x += dt * beltSpeed * 0.92;
        rc.mesh.position.x = rc.x;
        if (rc.x >= -0.58) {
          // Split into TWO half-cylinders!
          scene.remove(rc.mesh);
          rawCores.splice(i, 1);

          spawnCutBurst();
          propsRef.current.onSawCut?.();

          // Half A -> Side conveyor to 1/2 Kern Ombori rack
          const halfA = createHalfCoreMesh(rockMat, cutFaceMat, 0.52);
          halfA.position.set(-0.55, beltY + 0.08, convZ - 0.35);
          halfA.rotation.y = Math.PI / 2;
          scene.add(halfA);
          archiveHalves.push({ mesh: halfA, z: convZ - 0.35 });

          // Half B -> Forward conveyor into 105°C Oven
          const halfB = createHalfCoreMesh(rockMat, cutFaceMat, 0.56);
          halfB.position.set(-0.22, beltY + 0.08, convZ);
          scene.add(halfB);
          ovenHalves.push({ mesh: halfB, x: -0.22, stage: 'toOven', ovenTimer: 0 });
        }
      }

      // --- Update 1/2 Archive Halves riding side conveyor ---
      for (let i = archiveHalves.length - 1; i >= 0; i--) {
        const ah = archiveHalves[i];
        ah.z -= dt * sawSpeed * 0.95;
        ah.mesh.position.z = ah.z;
        if (ah.z <= -3.35) {
          scene.remove(ah.mesh);
          archiveHalves.splice(i, 1);
          propsRef.current.onHalfCoreStored();
        }
      }

      // --- Update 1/2 Sample Halves moving through 105°C Oven ---
      for (let i = ovenHalves.length - 1; i >= 0; i--) {
        const oh = ovenHalves[i];
        if (oh.stage === 'toOven') {
          oh.x += dt * beltSpeed * 0.95;
          oh.mesh.position.x = oh.x;
          if (oh.x >= 1.5) {
            oh.stage = 'insideOven';
            oh.mesh.visible = false;
            oh.ovenTimer = 0;
          }
        } else if (oh.stage === 'insideOven') {
          oh.ovenTimer += dt * ovenSpeed;
          if (oh.ovenTimer >= 1.35) {
            oh.stage = 'exiting';
            oh.x = 3.25;
            oh.mesh.position.x = oh.x;
            oh.mesh.visible = true;
            // Warm dried color tint (using shared dried material via child swap or gentle scale pulse)
            oh.mesh.children.forEach((child) => {
              if (child instanceof THREE.Mesh) {
                child.material = driedCrateMat;
              }
            });
          }
        } else {
          oh.x += dt * beltSpeed * 0.98;
          oh.mesh.position.x = oh.x;
          if (oh.x >= 4.45) {
            scene.remove(oh.mesh);
            ovenHalves.splice(i, 1);
            addWaitingCrate();
          }
        }
      }

      // --- Steam Puffs from 105°C Oven Chimney ---
      steamAcc += dt * (boosted ? 2.2 : 1.0);
      if (steamAcc >= 0.42) {
        steamAcc = 0;
        spawnSteamPuff();
      }

      // --- Update Particles (sparks, water, steam) ---
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        const frac = p.life / p.maxLife;
        if (frac >= 1) {
          scene.remove(p.mesh);
          if (p.kind === 'steam') {
            (p.mesh.material as THREE.Material).dispose();
          }
          particles.splice(i, 1);
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.kind === 'steam') {
          const s = 0.55 + frac * 1.15;
          p.mesh.scale.setScalar(s);
          (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.65;
        } else {
          p.vel.y -= 6.8 * dt;
          p.mesh.scale.setScalar(1 - frac * 0.6);
        }
      }

      // --- Mini Forklift Delivery Loop ---
      const flSpeed = (2.1 + (oLvl - 1) * 0.25) * globalMult;
      if (flState === 'idle') {
        forklift.group.position.lerp(palletStop, dt * 3);
        if (waitingCrates.length > 0) {
          const crate = waitingCrates.pop()!;
          scene.remove(crate.mesh);
          forklift.carriedCrate.visible = true;
          flState = 'toDock';
          flTimer = 0;
        }
      } else if (flState === 'toDock') {
        const dir = tempVec.copy(dockStop).sub(forklift.group.position);
        const dist = dir.length();
        if (dist < 0.08) {
          flState = 'delivering';
          flTimer = 0;
        } else {
          dir.normalize();
          forklift.group.position.addScaledVector(dir, Math.min(dist, flSpeed * dt));
          forklift.group.rotation.y = Math.atan2(dir.x, dir.z);
          forklift.wheels.forEach((w) => (w.rotation.x += dt * flSpeed * 5));
        }
      } else if (flState === 'delivering') {
        flTimer += dt * globalMult;
        if (flTimer >= 0.35 && forklift.carriedCrate.visible) {
          forklift.carriedCrate.visible = false;
          const pt = projectToScreen(dockPopupWorld);
          propsRef.current.onCrateDelivered(pt.x, pt.y);
        }
        if (flTimer >= 0.72) {
          flState = 'toPallet';
        }
      } else if (flState === 'toPallet') {
        const dir = tempVec.copy(palletStop).sub(forklift.group.position);
        const dist = dir.length();
        if (dist < 0.08) {
          flState = 'idle';
        } else {
          dir.normalize();
          forklift.group.position.addScaledVector(dir, Math.min(dist, flSpeed * dt));
          forklift.group.rotation.y = Math.atan2(dir.x, dir.z);
          forklift.wheels.forEach((w) => (w.rotation.x += dt * flSpeed * 5));
        }
      }

      // --- Update Clamped Camera & Project Minimal 3D Machine Labels ---
      controls.update();
      renderer.render(scene, camera);

      if (sawLabelRef.current) {
        const p = projectToScreen(sawLabelWorld);
        sawLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (ovenLabelRef.current) {
        const p = projectToScreen(ovenLabelWorld);
        ovenLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
    };

    rafId = requestAnimationFrame(animate);

    // --- Resize Observer ---
    const handleResize = () => applyResponsiveCamera();
    window.addEventListener('resize', handleResize);

    // --- Strict Resource Disposal on Unmount ---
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
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      concreteTex.dispose();
      beltTexMain.dispose();
      beltTexSide.dispose();
      hazardTex.dispose();
      rockTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Minimal crisp floating machine badges (updated via DOM ref at 60fps) */}
      <div
        ref={sawLabelRef}
        className="pointer-events-none fixed left-0 top-0 z-10 rounded-full border border-amber-300/50 bg-[#1a1510]/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Arralash
      </div>
      <div
        ref={ovenLabelRef}
        className="pointer-events-none fixed left-0 top-0 z-10 rounded-full border border-orange-400/60 bg-[#24160e]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-orange-200 shadow-lg backdrop-blur-md font-mono-num"
        style={{ willChange: 'transform' }}
      >
        105°C
      </div>
    </div>
  );
}
