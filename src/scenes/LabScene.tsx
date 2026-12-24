import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface LabSceneProps {
  qaqcLevel: number;
  analyzerLevel: number;
  workerCount: number;
  boostActive: boolean;
  labQueue: number;
  onConsumeLabQueue: () => void;
  onAssayCompleted: (screenX: number, screenY: number) => void;
  onSpectrometerScan?: () => void;
}

interface LabWorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedPouch: THREE.Group;
  phase: 'toIntake' | 'waiting' | 'picking' | 'toQaqc' | 'preparing';
  t: number;
  speed: number;
  bobOffset: number;
  intakePos: THREE.Vector3;
  benchPos: THREE.Vector3;
}

interface AssayTrayEntity {
  mesh: THREE.Group;
  x: number;
  stage: 'toSpectrometer' | 'scanning' | 'exiting';
  scanTimer: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createLabTileTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Clean light slate-gray/white tiled lab floor (#c4ccd4)
  ctx.fillStyle = '#c4ccd4';
  ctx.fillRect(0, 0, size, size);

  const tileCount = 6;
  const tile = size / tileCount;
  for (let gx = 0; gx < tileCount; gx++) {
    for (let gy = 0; gy < tileCount; gy++) {
      const delta = ((gx + gy) % 2 === 0 ? 3 : -3) + ((gx * 5 + gy * 11) % 5) - 2;
      const r = 196 + delta;
      const g = 204 + delta;
      const b = 212 + delta;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(gx * tile + 1.5, gy * tile + 1.5, tile - 3, tile - 3);
    }
  }

  // Crisp subtle grout seams
  ctx.strokeStyle = 'rgba(130, 145, 158, 0.55)';
  ctx.lineWidth = 2;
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

function createCleanBeltTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2e8b57';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = '#247449';
    ctx.fillRect(x, 0, 7, h);
    ctx.fillStyle = '#3da56d';
    ctx.fillRect(x + 7, 0, 4, h);
  }

  ctx.strokeStyle = 'rgba(218, 250, 236, 0.34)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, 28);
  ctx.lineTo(74, 64);
  ctx.lineTo(46, 100);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDashedZoneGroup(width: number, depth: number, color = 0x2c7a7b): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.5,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const dashLen = 0.36;
  const gap = 0.2;
  const thickness = 0.075;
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

function createSealedPouchMesh(
  pouchMat: THREE.Material,
  tealMat: THREE.Material,
  amberMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.24), pouchMat);
  body.position.y = 0.05;
  body.castShadow = true;
  g.add(body);
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.032, 0.045), tealMat);
  seal.position.set(0, 0.102, -0.075);
  g.add(seal);
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.065), amberMat);
  dot.position.set(0.02, 0.102, 0.035);
  g.add(dot);
  return g;
}

function createQaqcAssayTrayMesh(
  stainlessMat: THREE.Material,
  pouchMat: THREE.Material,
  stdMat: THREE.Material,
  blankMat: THREE.Material,
  dupMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.065, 0.42), stainlessMat);
  base.position.y = 0.032;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Sample powder crucible cup
  const sampleCup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.14, 10), pouchMat);
  sampleCup.position.set(-0.12, 0.12, 0);
  sampleCup.castShadow = true;
  g.add(sampleCup);

  // Three glowing QA/QC control vials: Standart (gold), Blank (ice-white), Dublikat (cobalt)
  const vialGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8);
  const vials: [number, number, THREE.Material][] = [
    [0.06, -0.1, stdMat],
    [0.06, 0.0, blankMat],
    [0.06, 0.1, dupMat],
  ];
  for (const [vx, vz, mat] of vials) {
    const v = new THREE.Mesh(vialGeo, mat);
    v.position.set(vx, 0.16, vz);
    v.castShadow = true;
    g.add(v);
  }
  return g;
}

function createLabWorkerActor(
  mats: {
    coat: THREE.Material;
    pants: THREE.Material;
    skin: THREE.Material;
    hair: THREE.Material;
    gloves: THREE.Material;
    goggles: THREE.Material;
    pouch: THREE.Material;
    teal: THREE.Material;
    amber: THREE.Material;
  },
  intakePos: THREE.Vector3,
  benchPos: THREE.Vector3,
  initialPhaseT: number
): LabWorkerActor {
  const group = new THREE.Group();

  // White lab coat torso & lower skirt
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 10), mats.coat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  const coatHem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.28, 10), mats.coat);
  coatHem.position.y = 0.42;
  coatHem.castShadow = true;
  group.add(coatHem);

  // Teal shirt collar V-neck accent
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), mats.teal);
  collar.position.set(0, 0.72, 0.1);
  group.add(collar);

  // Head + tidy dark hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.hair
  );
  hair.position.set(0, 0.93, -0.015);
  hair.castShadow = true;
  group.add(hair);

  // Crisp cyan safety goggles
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.08), mats.goggles);
  goggles.position.set(0, 0.91, 0.105);
  group.add(goggles);

  // Dark slate trousers / legs
  const legGeo = new THREE.CapsuleGeometry(0.062, 0.18, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.pants);
  leftLeg.position.set(-0.08, 0.22, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.pants);
  rightLeg.position.set(0.08, 0.22, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // White lab-coat arms with bright blue nitrile gloves at hands
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.19, 4, 8);
  const gloveGeo = new THREE.SphereGeometry(0.056, 8, 8);

  const leftArm = new THREE.Mesh(armGeo, mats.coat);
  leftArm.position.set(-0.21, 0.62, 0);
  leftArm.castShadow = true;
  const lGlove = new THREE.Mesh(gloveGeo, mats.gloves);
  lGlove.position.set(0, -0.14, 0.02);
  leftArm.add(lGlove);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, mats.coat);
  rightArm.position.set(0.21, 0.62, 0);
  rightArm.castShadow = true;
  const rGlove = new THREE.Mesh(gloveGeo, mats.gloves);
  rGlove.position.set(0, -0.14, 0.02);
  rightArm.add(rGlove);
  group.add(rightArm);

  // Carried 0.074 mm sample pouch
  const carriedPouch = createSealedPouchMesh(mats.pouch, mats.teal, mats.amber);
  carriedPouch.position.set(0, 0.58, 0.27);
  carriedPouch.visible = false;
  group.add(carriedPouch);

  group.position.copy(intakePos).lerp(benchPos, initialPhaseT);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    carriedPouch,
    phase: initialPhaseT > 0.5 ? 'toQaqc' : 'toIntake',
    t: initialPhaseT,
    speed: 1.45 + Math.random() * 0.22,
    bobOffset: Math.random() * Math.PI * 2,
    intakePos: intakePos.clone(),
    benchPos: benchPos.clone(),
  };
}

export function LabScene({
  qaqcLevel,
  analyzerLevel,
  workerCount,
  boostActive,
  labQueue,
  onConsumeLabQueue,
  onAssayCompleted,
  onSpectrometerScan,
}: LabSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qaqcLabelRef = useRef<HTMLDivElement>(null);
  const assayLabelRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef({
    qaqcLevel,
    analyzerLevel,
    workerCount,
    boostActive,
    labQueue,
    onConsumeLabQueue,
    onAssayCompleted,
    onSpectrometerScan,
  });
  propsRef.current = {
    qaqcLevel,
    analyzerLevel,
    workerCount,
    boostActive,
    labQueue,
    onConsumeLabQueue,
    onAssayCompleted,
    onSpectrometerScan,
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
    renderer.toneMappingExposure = 0.98;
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
        camera.fov = 43;
        camera.position.set(23.2, 20.3, 26.9);
        controls.maxDistance = 52;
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

    // --- Clean Bright Balanced Lab Lighting (Rich Shadows, Never Washed Out) ---
    const ambientLight = new THREE.AmbientLight(0xeef5fc, 0.24);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(0xf2f8ff, 0x7b8894, 0.64);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.56);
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

    const rimLight = new THREE.DirectionalLight(0xaee6f7, 0.55);
    rimLight.position.set(-10, 7.5, -6);
    scene.add(rimLight);

    // --- Procedural Textures & Shared Materials ---
    const tileTex = createLabTileTexture();
    const beltTex = createCleanBeltTexture();

    const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.72, metalness: 0.04 });
    const slabEdgeMat = new THREE.MeshStandardMaterial({ color: 0x4d5a67, roughness: 0.78, metalness: 0.08 });
    const labWallUpperMat = new THREE.MeshStandardMaterial({ color: 0xd4dde5, roughness: 0.82, metalness: 0.02 });
    const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.58, metalness: 0.12 });
    const tealDarkMat = new THREE.MeshStandardMaterial({ color: 0x205d5e, roughness: 0.52, metalness: 0.18 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x52606e, roughness: 0.48, metalness: 0.28 });
    const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, roughness: 0.48, metalness: 0.34 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ea, roughness: 0.26, metalness: 0.56 });
    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: 0x8ad6f5,
      emissive: 0x62bee8,
      emissiveIntensity: 0.58,
      roughness: 0.16,
      metalness: 0.06,
    });
    const shieldGlassMat = new THREE.MeshStandardMaterial({
      color: 0xa6ecfa,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.1,
    });
    const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.68, metalness: 0.06 });
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.72, metalness: 0.02 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.12 });

    // Glowing QA/QC control vial materials (Standart, Blank, Dublikat)
    const vialStdMat = new THREE.MeshStandardMaterial({
      color: 0xffcf40,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const vialBlankMat = new THREE.MeshStandardMaterial({
      color: 0xe6f9ff,
      emissive: 0x99e9ff,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    });
    const vialDupMat = new THREE.MeshStandardMaterial({
      color: 0x4c9aff,
      emissive: 0x2563eb,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });

    const labWorkerMats = {
      coat: new THREE.MeshStandardMaterial({ color: 0xf5f8fc, roughness: 0.72, metalness: 0.02 }),
      pants: new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.8 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
      hair: new THREE.MeshStandardMaterial({ color: 0x362d26, roughness: 0.85 }),
      gloves: new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.42, metalness: 0.05 }),
      goggles: new THREE.MeshStandardMaterial({
        color: 0x7be8f6,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.35,
        roughness: 0.15,
      }),
      pouch: pouchMat,
      teal: tealWallMat,
      amber: amberMat,
    };

    // --- Floor Slab & Modern Lab Cutaway Walls ---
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

    // Upper light walls + sleek teal accent lower wainscot (#2c7a7b)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(floorW, wallH, wallT), labWallUpperMat);
    backWall.position.set(0, wallH / 2, -floorD / 2 + wallT / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, floorD), labWallUpperMat);
    leftWall.position.set(-floorW / 2 + wallT / 2, wallH / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);

    const backTealBand = new THREE.Mesh(new THREE.BoxGeometry(floorW, 1.38, 0.34), tealWallMat);
    backTealBand.position.set(0, 0.69, -floorD / 2 + 0.17);
    backTealBand.receiveShadow = true;
    scene.add(backTealBand);

    const leftTealBand = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.38, floorD), tealWallMat);
    leftTealBand.position.set(-floorW / 2 + 0.17, 0.69, 0);
    leftTealBand.receiveShadow = true;
    scene.add(leftTealBand);

    // Brushed steel caps & architectural columns
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(floorW + 0.1, 0.18, 0.36), steelMat);
    backCap.position.set(0, wallH + 0.08, -floorD / 2 + 0.15);
    scene.add(backCap);
    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, floorD + 0.1), steelMat);
    leftCap.position.set(-floorW / 2 + 0.15, wallH + 0.08, 0);
    scene.add(leftCap);

    for (const bx of [-6.08, -2.0, 2.2, 6.08]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, wallH + 0.05, 0.36), steelMat);
      col.position.set(bx, wallH / 2, -floorD / 2 + 0.2);
      col.castShadow = true;
      scene.add(col);
    }
    for (const bz of [-1.8, 1.8, 5.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH + 0.05, 0.22), steelMat);
      col.position.set(-floorW / 2 + 0.2, wallH / 2, bz);
      col.castShadow = true;
      scene.add(col);
    }

    // Crisp wide glass laboratory windows
    const addLabWindowBack = (wx: number, wy: number, ww: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, -floorD / 2 + 0.29);
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.16, wh + 0.16, 0.12), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.14), windowGlassMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, wh, 0.17), stainlessMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.06, 0.17), stainlessMat));
      scene.add(wg);
    };
    addLabWindowBack(-4.0, 2.8, 2.5, 1.4);
    addLabWindowBack(0.1, 2.8, 2.5, 1.4);
    addLabWindowBack(4.15, 2.8, 2.5, 1.4);

    const addLabWindowLeft = (wz: number, wy: number, wd: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(-floorW / 2 + 0.29, wy, wz);
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, wh + 0.16, wd + 0.16), steelMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, wh, wd), windowGlassMat));
      wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, wh, 0.06), stainlessMat));
      scene.add(wg);
    };
    addLabWindowLeft(0.0, 2.8, 2.4, 1.35);
    addLabWindowLeft(3.4, 2.8, 1.9, 1.35);

    // --- Floor Safety Zones (Crisp Teal & Amber Lab Outlines) ---
    const intakeZone = createDashedZoneGroup(2.3, 2.7, 0x2c7a7b);
    intakeZone.position.set(-4.35, 0, 1.35);
    scene.add(intakeZone);

    const qaqcZone = createDashedZoneGroup(2.7, 2.4, 0x3b82f6);
    qaqcZone.position.set(-1.35, 0, -0.55);
    scene.add(qaqcZone);

    const specZone = createDashedZoneGroup(2.85, 2.6, 0x2c7a7b);
    specZone.position.set(2.55, 0, -0.55);
    scene.add(specZone);

    const certZone = createDashedZoneGroup(2.4, 2.0, 0xf5b82e);
    certZone.position.set(4.1, 0, 2.55);
    scene.add(certZone);

    // --- 1. Incoming Sealed 0.074 mm Pouch Intake Counter (from Ombor) ---
    const intakeTable = new THREE.Group();
    intakeTable.position.set(-4.35, 0, 1.35);
    const iBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.74, 2.15), tealWallMat);
    iBase.position.y = 0.37;
    iBase.castShadow = true;
    iBase.receiveShadow = true;
    intakeTable.add(iBase);
    const iTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 2.26), stainlessMat);
    iTop.position.y = 0.79;
    iTop.castShadow = true;
    iTop.receiveShadow = true;
    intakeTable.add(iTop);
    scene.add(intakeTable);

    // Visible stack of incoming labQueue pouches on intake stainless counter
    const queuePouchSlots: THREE.Group[] = [];
    for (let layer = 0; layer < 2; layer++) {
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 2; col++) {
          const p = createSealedPouchMesh(pouchMat, tealWallMat, amberMat);
          p.position.set(-4.62 + col * 0.5, 0.845 + layer * 0.125, 0.58 + row * 0.5);
          p.visible = false;
          scene.add(p);
          queuePouchSlots.push(p);
        }
      }
    }

    // --- 2. Stage 8: QA/QC Bench (Standart / Blank / Dublikat Glowing Control Vials) ---
    const qaqcGroup = new THREE.Group();
    qaqcGroup.position.set(-1.35, 0, -0.55);

    const benchCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.78, 1.48), tealWallMat);
    benchCabinet.position.y = 0.39;
    benchCabinet.castShadow = true;
    benchCabinet.receiveShadow = true;
    qaqcGroup.add(benchCabinet);

    // Cabinet drawer accents
    for (const dx of [-0.62, 0, 0.62]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.05), tealDarkMat);
      door.position.set(dx, 0.4, 0.75);
      qaqcGroup.add(door);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), stainlessMat);
      handle.position.set(dx, 0.58, 0.79);
      qaqcGroup.add(handle);
    }

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.1, 1.62), stainlessMat);
    benchTop.position.y = 0.83;
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    qaqcGroup.add(benchTop);

    // Glass QA/QC clean-bench splash hood along back
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.06), shieldGlassMat);
    hoodBack.position.set(0, 1.34, -0.68);
    qaqcGroup.add(hoodBack);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.12, 0.68), stainlessMat);
    hoodTop.position.set(0, 1.84, -0.42);
    hoodTop.castShadow = true;
    qaqcGroup.add(hoodTop);

    // Three color-coded glowing control vial racks: Standart (gold), Blank (ice), Dublikat (cobalt)
    const addVialRack = (rx: number, rz: number, mat: THREE.Material) => {
      const rack = new THREE.Group();
      rack.position.set(rx, 0.88, rz);
      const holder = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), gunmetalMat);
      holder.position.y = 0.04;
      holder.castShadow = true;
      rack.add(holder);
      for (let i = -1; i <= 1; i++) {
        const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10), mat);
        vial.position.set(i * 0.13, 0.18, 0);
        vial.castShadow = true;
        rack.add(vial);
      }
      qaqcGroup.add(rack);
    };
    addVialRack(-0.62, -0.35, vialStdMat);
    addVialRack(0.0, -0.35, vialBlankMat);
    addVialRack(0.62, -0.35, vialDupMat);

    // Analytical micro-scale on right side of QA/QC bench
    const scaleBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.34), gunmetalMat);
    scaleBody.position.set(0.72, 0.94, 0.35);
    qaqcGroup.add(scaleBody);
    const scalePan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), stainlessMat);
    scalePan.position.set(0.72, 1.02, 0.35);
    qaqcGroup.add(scalePan);

    const qaqcLight = new THREE.PointLight(0x66e0ff, 1.4, 4.2, 1.6);
    qaqcLight.position.set(0, 1.45, -0.15);
    qaqcGroup.add(qaqcLight);

    scene.add(qaqcGroup);

    // --- Clean Stainless/Emerald Conveyor (QA/QC -> Spectrometer -> Output Table) ---
    const beltY = 0.82;
    const convZ = -0.55;
    const addLabConveyor = (xStart: number, xEnd: number) => {
      const len = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.74), stainlessMat);
      frame.position.set(cx, beltY - 0.07, convZ);
      frame.castShadow = true;
      frame.receiveShadow = true;
      scene.add(frame);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.62), beltMat);
      belt.position.set(cx, beltY, convZ);
      belt.receiveShadow = true;
      scene.add(belt);
      for (const lx of [xStart + 0.16, xEnd - 0.16]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, beltY - 0.1, 0.62), steelMat);
        leg.position.set(lx, (beltY - 0.1) / 2, convZ);
        scene.add(leg);
      }
    };
    addLabConveyor(-0.22, 1.65);
    addLabConveyor(3.45, 4.75);

    // --- 3. Stage 9: Kimyoviy Tahlil Spectrometer (Teal & Gunmetal + Animated Beam & Screen) ---
    const specGroup = new THREE.Group();
    specGroup.position.set(2.55, 0, convZ);

    // Heavy gunmetal instrument plinth
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.76, 1.72), gunmetalMat);
    sBase.position.y = 0.38;
    sBase.castShadow = true;
    sBase.receiveShadow = true;
    specGroup.add(sBase);

    // Main sleek teal upper housing (back & sides, open cutaway front with tinted glass!)
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.56, 0.78), tealWallMat);
    sBack.position.set(0, 1.54, -0.45);
    sBack.castShadow = true;
    sBack.receiveShadow = true;
    specGroup.add(sBack);

    const sTop = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 1.76), gunmetalMat);
    sTop.position.set(0, 2.34, 0);
    sTop.castShadow = true;
    specGroup.add(sTop);

    // Transparent sapphire analysis chamber shield
    const chamberGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.92, 0.06), shieldGlassMat);
    chamberGlass.position.set(0, 1.24, 0.78);
    specGroup.add(chamberGlass);

    // Internal stainless sample stage
    const scanStage = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.84), stainlessMat);
    scanStage.position.set(0, 0.82, 0.16);
    specGroup.add(scanStage);

    // Animated Sweeping Optical Laser Scan Beam inside chamber
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38f9e4,
      transparent: true,
      opacity: 0.72,
    });
    const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.76), scanBeamMat);
    scanBeam.position.set(0, 1.44, 0.18);
    specGroup.add(scanBeam);

    // Top-mounted Animated Spectrum Status Screen (Au / Cu / Fe glowing bars)
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.12), gunmetalMat);
    screenFrame.position.set(0, 2.02, 0.84);
    screenFrame.rotation.x = -0.18;
    specGroup.add(screenFrame);

    const screenBg = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.44, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x0d1b24, emissive: 0x0b2a34, emissiveIntensity: 0.8 })
    );
    screenBg.position.set(0, 2.02, 0.89);
    screenBg.rotation.x = -0.18;
    specGroup.add(screenBg);

    // 4 animated spectrum readout bars (Au gold, Cu orange, Fe sky-blue, QA/QC emerald)
    const barColors = [0xffcf40, 0xf97316, 0x60a5fa, 0x34d399];
    const spectrumBars: THREE.Mesh[] = [];
    barColors.forEach((col, idx) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.24, 0.04),
        new THREE.MeshBasicMaterial({ color: col })
      );
      bar.position.set(-0.33 + idx * 0.22, 1.98, 0.92);
      bar.rotation.x = -0.18;
      specGroup.add(bar);
      spectrumBars.push(bar);
    });

    // Overhead stainless fume exhaust duct
    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.4, 12), stainlessMat);
    exhaustPipe.position.set(0, 3.12, -0.32);
    exhaustPipe.castShadow = true;
    specGroup.add(exhaustPipe);

    const specLight = new THREE.PointLight(0x38f9e4, 2.2, 5.2, 1.6);
    specLight.position.set(0, 1.45, 0.85);
    specGroup.add(specLight);

    scene.add(specGroup);

    // --- Output Certified Results Table (Front-Right) ---
    const certTable = new THREE.Group();
    certTable.position.set(4.15, 0, 2.45);
    const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 1.15), steelMat);
    cBase.position.y = 0.36;
    cBase.castShadow = true;
    cBase.receiveShadow = true;
    certTable.add(cBase);
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 1.26), stainlessMat);
    cTop.position.y = 0.765;
    cTop.castShadow = true;
    certTable.add(cTop);

    // Certified assay report folders & monitor on front-right desk
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.08), gunmetalMat);
    monitor.position.set(-0.35, 1.12, -0.22);
    monitor.rotation.y = 0.3;
    monitor.castShadow = true;
    certTable.add(monitor);
    const monitorScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.75 })
    );
    monitorScreen.position.set(-0.34, 1.12, -0.18);
    monitorScreen.rotation.y = 0.3;
    certTable.add(monitorScreen);

    const certStack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.32), amberMat);
    certStack.position.set(0.38, 0.88, 0.15);
    certStack.castShadow = true;
    certTable.add(certStack);
    scene.add(certTable);

    // --- Dynamic Workers & Assay Trays ---
    const workers: LabWorkerActor[] = [];
    const syncWorkers = () => {
      const targetCount = Math.max(2, Math.min(6, propsRef.current.workerCount));
      while (workers.length < targetCount) {
        const idx = workers.length;
        const intakePos = new THREE.Vector3(-3.32, 0, idx % 2 === 0 ? 0.92 : 1.78);
        const benchPos = new THREE.Vector3(-1.55 + (idx % 2) * 0.42, 0, 0.56);
        const w = createLabWorkerActor(labWorkerMats, intakePos, benchPos, (idx * 0.44) % 1);
        workers.push(w);
        scene.add(w.group);
      }
    };
    syncWorkers();

    const trays: AssayTrayEntity[] = [];
    const particles: SparkParticle[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0x45f7df });

    const disposeTransientGroup = (group: THREE.Group) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.geometry) {
          child.geometry.dispose();
        }
      });
    };

    const spawnScanSparkles = () => {
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(sparkGeo, sparkMat);
        m.position.set(
          2.55 + (Math.random() - 0.5) * 0.6,
          1.25 + Math.random() * 0.35,
          convZ + (Math.random() - 0.5) * 0.35
        );
        scene.add(m);
        particles.push({
          mesh: m,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.1 + Math.random() * 1.0, (Math.random() - 0.5) * 1.0),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
        });
      }
    };

    // Seed 2 initial assay trays so Lab is immediately alive right at frame 1!
    const seedAssayTray = (x: number, stage: 'toSpectrometer' | 'scanning') => {
      const mesh = createQaqcAssayTrayMesh(stainlessMat, pouchMat, vialStdMat, vialBlankMat, vialDupMat);
      mesh.position.set(x, beltY + 0.025, convZ);
      scene.add(mesh);
      trays.push({ mesh, x, stage, scanTimer: 0 });
    };
    seedAssayTray(0.25, 'toSpectrometer');
    seedAssayTray(2.55, 'scanning');

    // --- Screen Projection & Non-Overlapping Badge Anchors ---
    const tempVec = new THREE.Vector3();
    const projectToScreen = (world: THREE.Vector3): { x: number; y: number } => {
      tempVec.copy(world).project(camera);
      return {
        x: (tempVec.x * 0.5 + 0.5) * container.clientWidth,
        y: (-tempVec.y * 0.5 + 0.5) * container.clientHeight,
      };
    };

    const qaqcLabelWorld = new THREE.Vector3(-2.35, 2.52, -0.2);
    const assayLabelWorld = new THREE.Vector3(3.15, 3.05, -0.55);
    const payoutPopupWorld = new THREE.Vector3(3.85, 1.75, 0.35);

    // --- Main 60fps Animation Loop ---
    let prevTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const {
        qaqcLevel: qLvl,
        analyzerLevel: aLvl,
        boostActive: boosted,
        labQueue: queueCount,
      } = propsRef.current;

      const globalMult = boosted ? 2.0 : 1.0;
      const qaqcSpeed = (0.95 + (qLvl - 1) * 0.22) * globalMult;
      const scanSpeed = (0.92 + (aLvl - 1) * 0.24) * globalMult;
      const beltSpeed = (0.95 + (aLvl - 1) * 0.14) * globalMult;

      syncWorkers();

      // Sync visible incoming 0.074 mm pouches on intake stainless counter
      const visibleQueue = Math.min(queuePouchSlots.length, queueCount);
      for (let i = 0; i < queuePouchSlots.length; i++) {
        queuePouchSlots[i].visible = i < visibleQueue;
      }

      // Scroll lab conveyor texture
      beltTex.offset.x -= dt * 0.62 * beltSpeed;

      // Animate Spectrometer sweeping laser beam & live Au/Cu/Fe spectrum bars
      const isScanningAny = trays.some((t) => t.stage === 'scanning');
      scanBeam.position.x = Math.sin(now * 0.0055 * globalMult) * 0.58;
      scanBeamMat.opacity = isScanningAny ? 0.62 + 0.28 * Math.sin(now * 0.018) : 0.22;
      specLight.intensity = isScanningAny ? 2.4 + Math.sin(now * 0.015) * 0.5 : 1.15;

      spectrumBars.forEach((bar, idx) => {
        const wave = 0.55 + 0.45 * Math.sin(now * 0.007 * globalMult + idx * 1.7);
        bar.scale.y = isScanningAny ? 0.5 + wave * 1.15 : 0.45 + wave * 0.35;
      });

      // --- Update White-Coat Lab Workers ---
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const wSpeed = w.speed * globalMult;

        if (w.phase === 'toIntake') {
          w.t += dt * wSpeed * 0.92;
          w.group.position.lerpVectors(w.benchPos, w.intakePos, Math.min(1, w.t));
          w.group.lookAt(w.intakePos.x, 0, w.intakePos.z);
          const swing = Math.sin(now * 0.011 * globalMult + w.bobOffset) * 0.42;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -swing * 0.65;
          w.rightArm.rotation.x = swing * 0.65;
          w.group.position.y = Math.abs(Math.sin(now * 0.011 * globalMult + w.bobOffset)) * 0.035;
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
          if (propsRef.current.labQueue > 0 && trays.length < 4) {
            propsRef.current.onConsumeLabQueue();
            w.phase = 'picking';
            w.t = 0;
          }
        } else if (w.phase === 'picking') {
          w.t += dt * wSpeed * 2.0;
          w.leftArm.rotation.x = -1.0;
          w.rightArm.rotation.x = -1.0;
          if (w.t >= 1) {
            w.carriedPouch.visible = true;
            w.phase = 'toQaqc';
            w.t = 0;
          }
        } else if (w.phase === 'toQaqc') {
          w.t += dt * wSpeed * 0.85;
          w.group.position.lerpVectors(w.intakePos, w.benchPos, Math.min(1, w.t));
          w.group.lookAt(w.benchPos.x, 0, w.benchPos.z);
          const swing = Math.sin(now * 0.01 * globalMult + w.bobOffset) * 0.4;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -1.05;
          w.rightArm.rotation.x = -1.05;
          w.group.position.y = Math.abs(Math.sin(now * 0.01 * globalMult + w.bobOffset)) * 0.032;
          if (w.t >= 1) {
            w.phase = 'preparing';
            w.t = 0;
          }
        } else if (w.phase === 'preparing') {
          w.group.lookAt(-1.35, 0, -0.55);
          w.t += dt * qaqcSpeed * 1.15;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = -1.1 + Math.sin(now * 0.02) * 0.15;
          w.rightArm.rotation.x = -1.1 - Math.sin(now * 0.02) * 0.15;
          if (w.t >= 0.5 && w.carriedPouch.visible) {
            w.carriedPouch.visible = false;
            const tray = createQaqcAssayTrayMesh(
              stainlessMat,
              pouchMat,
              vialStdMat,
              vialBlankMat,
              vialDupMat
            );
            tray.position.set(-0.1, beltY + 0.025, convZ);
            scene.add(tray);
            trays.push({ mesh: tray, x: -0.1, stage: 'toSpectrometer', scanTimer: 0 });
          }
          if (w.t >= 1) {
            w.phase = 'toIntake';
            w.t = 0;
          }
        }
      }

      // --- Stage 9: Assay Trays -> Spectrometer Scanning -> Verified Payout ---
      for (let i = trays.length - 1; i >= 0; i--) {
        const tr = trays[i];
        if (tr.stage === 'toSpectrometer') {
          tr.x += dt * beltSpeed * 0.95;
          tr.mesh.position.x = tr.x;
          if (tr.x >= 2.55) {
            tr.x = 2.55;
            tr.mesh.position.x = 2.55;
            tr.stage = 'scanning';
            tr.scanTimer = 0;
            propsRef.current.onSpectrometerScan?.();
          }
        } else if (tr.stage === 'scanning') {
          tr.scanTimer += dt * scanSpeed;
          if (tr.scanTimer >= 1.45) {
            tr.stage = 'exiting';
            tr.x = 3.5;
            tr.mesh.position.x = tr.x;
            spawnScanSparkles();
          }
        } else {
          tr.x += dt * beltSpeed * 0.98;
          tr.mesh.position.x = tr.x;
          if (tr.x >= 4.72) {
            scene.remove(tr.mesh);
            disposeTransientGroup(tr.mesh);
            trays.splice(i, 1);
            const pt = projectToScreen(payoutPopupWorld);
            propsRef.current.onAssayCompleted(pt.x, pt.y);
          }
        }
      }

      // Update optical sparkles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        const frac = p.life / p.maxLife;
        if (frac >= 1) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(1 - frac * 0.75);
      }

      controls.update();
      renderer.render(scene, camera);

      if (qaqcLabelRef.current) {
        const p = projectToScreen(qaqcLabelWorld);
        qaqcLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
      }
      if (assayLabelRef.current) {
        const p = projectToScreen(assayLabelWorld);
        assayLabelRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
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
      geometries.add(sparkGeo);
      materials.add(sparkMat);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());

      tileTex.dispose();
      beltTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden touch-none">
      {/* Minimal crisp machine badges — cleanly separated on 390x844 */}
      <div
        ref={qaqcLabelRef}
        id="badge-lab-qaqc"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-sky-300/65 bg-[#11202c]/86 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-sky-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        QA/QC
      </div>

      <div
        ref={assayLabelRef}
        id="badge-lab-assay"
        className="pointer-events-none fixed left-0 top-0 z-10 whitespace-nowrap rounded-full border border-emerald-300/65 bg-[#0e2324]/88 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-emerald-100 shadow-lg backdrop-blur-md"
        style={{ willChange: 'transform' }}
      >
        Kimyoviy tahlil
      </div>
    </div>
  );
}
