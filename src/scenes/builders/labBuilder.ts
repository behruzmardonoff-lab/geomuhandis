import * as THREE from 'three';
import {
  applyUpgradeVisualTier,
  createCleanLabBeltTexture,
  createDashedZoneGroup,
  createSealedPouchMesh,
  disposeTransientGroup,
} from './shared';

export interface LabUpdateParams {
  qaqcLevel: number;
  analyzerLevel: number;
  workerCount: number;
  labQueue: number;
  boostActive: boolean;
}

export interface LabRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: LabUpdateParams) => void;
}

interface LabScientistActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedPouch: THREE.Group;
  phase: 'toIntake' | 'picking' | 'toQaqc' | 'preparing';
  t: number;
  speed: number;
  bobOffset: number;
  intakePos: THREE.Vector3;
  benchPos: THREE.Vector3;
}

function createQaqcAssayTrayMesh(
  stainlessMat: THREE.Material,
  pouchMat: THREE.Material,
  stdMat: THREE.Material,
  blankMat: THREE.Material,
  dupMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.065, 0.4), stainlessMat);
  base.position.y = 0.032;
  base.castShadow = true;
  g.add(base);

  const sampleCup = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.14, 10), pouchMat);
  sampleCup.position.set(-0.12, 0.12, 0);
  sampleCup.castShadow = true;
  g.add(sampleCup);

  const vialGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8);
  for (const [vx, vz, mat] of [
    [0.06, -0.1, stdMat],
    [0.06, 0.0, blankMat],
    [0.06, 0.1, dupMat],
  ] as [number, number, THREE.Material][]) {
    const v = new THREE.Mesh(vialGeo, mat);
    v.position.set(vx, 0.16, vz);
    v.castShadow = true;
    g.add(v);
  }
  return g;
}

function createLabScientist(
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
): LabScientistActor {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 10), mats.coat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  const coatHem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.28, 10), mats.coat);
  coatHem.position.y = 0.42;
  coatHem.castShadow = true;
  group.add(coatHem);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), mats.teal);
  collar.position.set(0, 0.72, 0.1);
  group.add(collar);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.hair
  );
  hair.position.set(0, 0.93, -0.015);
  group.add(hair);

  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.065, 0.08), mats.goggles);
  goggles.position.set(0, 0.91, 0.105);
  group.add(goggles);

  const legGeo = new THREE.CapsuleGeometry(0.062, 0.18, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.pants);
  leftLeg.position.set(-0.08, 0.22, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.pants);
  rightLeg.position.set(0.08, 0.22, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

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

export function buildLabInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.45
): LabRoomInstance {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const beltTex = createCleanLabBeltTexture(disposableTextures, 3);

  const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.58, metalness: 0.12 });
  const tealDarkMat = new THREE.MeshStandardMaterial({ color: 0x205d5e, roughness: 0.52, metalness: 0.18 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x52606e, roughness: 0.48, metalness: 0.28 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, roughness: 0.48, metalness: 0.34 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ea, roughness: 0.26, metalness: 0.56 });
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

  const vialStdMat = new THREE.MeshStandardMaterial({
    color: 0xffcf40,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const vialBlankMat = new THREE.MeshStandardMaterial({
    color: 0xe6f9ff,
    emissive: 0x99e9ff,
    emissiveIntensity: 1.0,
    roughness: 0.18,
  });
  const vialDupMat = new THREE.MeshStandardMaterial({
    color: 0x4c9aff,
    emissive: 0x2563eb,
    emissiveIntensity: 1.15,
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

  // --- Floor Safety Zones (Teal, Cobalt Blue, and Amber Dashed Outlines) ---
  const intakeZone = createDashedZoneGroup(1.85, 2.35, 0x2c7a7b);
  intakeZone.position.set(-2.95, 0, 1.35);
  root.add(intakeZone);

  const qaqcZone = createDashedZoneGroup(2.45, 2.15, 0x3b82f6);
  qaqcZone.position.set(-1.15, 0, -1.25);
  root.add(qaqcZone);

  const specZone = createDashedZoneGroup(2.55, 2.25, 0x2c7a7b);
  specZone.position.set(1.95, 0, -1.25);
  root.add(specZone);

  const certZone = createDashedZoneGroup(2.15, 1.75, 0xf5b82e);
  certZone.position.set(2.35, 0, 2.05);
  root.add(certZone);

  // --- 1. Incoming Sealed 0.074 mm Pouch Stainless Intake Counter ---
  const intakeTable = new THREE.Group();
  intakeTable.position.set(-2.95, 0, 1.35);
  const iBase = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.74, 1.85), tealWallMat);
  iBase.position.y = 0.37;
  iBase.castShadow = true;
  intakeTable.add(iBase);
  const iTop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 1.96), stainlessMat);
  iTop.position.y = 0.79;
  iTop.castShadow = true;
  intakeTable.add(iTop);
  root.add(intakeTable);

  const queuePouchSlots: THREE.Group[] = [];
  for (let layer = 0; layer < 2; layer++) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        const p = createSealedPouchMesh(pouchMat, tealWallMat, amberMat);
        p.position.set(-3.18 + col * 0.44, 0.845 + layer * 0.125, 0.8 + row * 0.52);
        p.visible = false;
        root.add(p);
        queuePouchSlots.push(p);
      }
    }
  }

  // --- 2. Stage 8: QA/QC Clean Bench with Glowing Control Vials (Standart / Blank / Dublikat) ---
  const convZ = -1.25;
  const qaqcGroup = new THREE.Group();
  qaqcGroup.position.set(-1.15, 0, convZ);

  const benchCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.78, 1.4), tealWallMat);
  benchCabinet.position.y = 0.39;
  benchCabinet.castShadow = true;
  qaqcGroup.add(benchCabinet);

  for (const dx of [-0.58, 0, 0.58]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.05), tealDarkMat);
    door.position.set(dx, 0.4, 0.71);
    qaqcGroup.add(door);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.06), stainlessMat);
    handle.position.set(dx, 0.58, 0.75);
    qaqcGroup.add(handle);
  }

  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 1.52), stainlessMat);
  benchTop.position.y = 0.83;
  benchTop.castShadow = true;
  qaqcGroup.add(benchTop);

  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.88, 0.06), shieldGlassMat);
  hoodBack.position.set(0, 1.32, -0.64);
  qaqcGroup.add(hoodBack);
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.12, 0.64), stainlessMat);
  hoodTop.position.set(0, 1.8, -0.38);
  hoodTop.castShadow = true;
  qaqcGroup.add(hoodTop);

  const addVialRack = (rx: number, rz: number, mat: THREE.Material) => {
    const rack = new THREE.Group();
    rack.position.set(rx, 0.88, rz);
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.22), gunmetalMat);
    holder.position.y = 0.04;
    rack.add(holder);
    for (let i = -1; i <= 1; i++) {
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10), mat);
      vial.position.set(i * 0.12, 0.18, 0);
      vial.castShadow = true;
      rack.add(vial);
    }
    qaqcGroup.add(rack);
  };
  addVialRack(-0.56, -0.32, vialStdMat);
  addVialRack(0.0, -0.32, vialBlankMat);
  addVialRack(0.56, -0.32, vialDupMat);

  const scaleBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.32), gunmetalMat);
  scaleBody.position.set(0.66, 0.94, 0.32);
  qaqcGroup.add(scaleBody);
  const scalePan = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), stainlessMat);
  scalePan.position.set(0.66, 1.02, 0.32);
  qaqcGroup.add(scalePan);

  root.add(qaqcGroup);

  // --- Clean Stainless/Emerald Lab Conveyor (QA/QC -> Spectrometer -> Output) ---
  const beltY = 0.82;
  const addLabConveyor = (xStart: number, xEnd: number) => {
    const len = xEnd - xStart;
    const cx = (xStart + xEnd) / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.7), stainlessMat);
    frame.position.set(cx, beltY - 0.07, convZ);
    frame.castShadow = true;
    root.add(frame);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.58), beltMat);
    belt.position.set(cx, beltY, convZ);
    root.add(belt);
    for (const lx of [xStart + 0.15, xEnd - 0.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, beltY - 0.1, 0.58), steelMat);
      leg.position.set(lx, (beltY - 0.1) / 2, convZ);
      root.add(leg);
    }
  };
  addLabConveyor(-0.1, 1.05);
  addLabConveyor(2.85, 3.65);

  // --- 3. Stage 9: Sleek Teal & Gunmetal Kimyoviy Tahlil Spectrometer + Scanning Light Beam ---
  const specGroup = new THREE.Group();
  specGroup.position.set(1.95, 0, convZ);

  const sBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.76, 1.62), gunmetalMat);
  sBase.position.y = 0.38;
  sBase.castShadow = true;
  specGroup.add(sBase);

  const sBack = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.52, 0.74), tealWallMat);
  sBack.position.set(0, 1.52, -0.42);
  sBack.castShadow = true;
  specGroup.add(sBack);

  const sTop = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 1.66), gunmetalMat);
  sTop.position.set(0, 2.3, 0);
  sTop.castShadow = true;
  specGroup.add(sTop);

  const chamberGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.9, 0.06), shieldGlassMat);
  chamberGlass.position.set(0, 1.24, 0.74);
  specGroup.add(chamberGlass);

  const scanStage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.8), stainlessMat);
  scanStage.position.set(0, 0.82, 0.15);
  specGroup.add(scanStage);

  const scanBeamMat = new THREE.MeshBasicMaterial({
    color: 0x38f9e4,
    transparent: true,
    opacity: 0.72,
  });
  const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.72), scanBeamMat);
  scanBeam.position.set(0, 1.42, 0.18);
  specGroup.add(scanBeam);

  // Top-mounted Animated Au / Cu / Fe Spectrum Status Screen
  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.54, 0.12), gunmetalMat);
  screenFrame.position.set(0, 1.98, 0.8);
  screenFrame.rotation.x = -0.18;
  specGroup.add(screenFrame);

  const screenBg = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.42, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0d1b24, emissive: 0x0b2a34, emissiveIntensity: 0.8 })
  );
  screenBg.position.set(0, 1.98, 0.85);
  screenBg.rotation.x = -0.18;
  specGroup.add(screenBg);

  const barColors = [0xffcf40, 0xf97316, 0x60a5fa, 0x34d399];
  const spectrumBars: THREE.Mesh[] = [];
  barColors.forEach((col, idx) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.22, 0.04),
      new THREE.MeshBasicMaterial({ color: col })
    );
    bar.position.set(-0.31 + idx * 0.21, 1.95, 0.88);
    bar.rotation.x = -0.18;
    specGroup.add(bar);
    spectrumBars.push(bar);
  });

  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.05, 12), stainlessMat);
  exhaustPipe.position.set(0, 2.9, -0.3);
  exhaustPipe.castShadow = true;
  specGroup.add(exhaustPipe);

  root.add(specGroup);

  // --- 4. Certified Results Monitoring Desk (Front-Right) ---
  const certTable = new THREE.Group();
  certTable.position.set(2.35, 0, 2.05);
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.1), steelMat);
  cBase.position.y = 0.36;
  cBase.castShadow = true;
  certTable.add(cBase);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 1.2), stainlessMat);
  cTop.position.y = 0.765;
  cTop.castShadow = true;
  certTable.add(cTop);

  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.08), gunmetalMat);
  monitor.position.set(-0.32, 1.12, -0.2);
  monitor.rotation.y = 0.3;
  certTable.add(monitor);
  const monitorScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.34, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.8 })
  );
  monitorScreen.position.set(-0.31, 1.12, -0.16);
  monitorScreen.rotation.y = 0.3;
  certTable.add(monitorScreen);

  const certStack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.3), amberMat);
  certStack.position.set(0.36, 0.88, 0.15);
  certStack.castShadow = true;
  certTable.add(certStack);

  root.add(certTable);

  // --- Dynamic White-Coat Scientists, QA/QC Trays & Optical Scan Sparkles ---
  const workers: LabScientistActor[] = [];
  const syncWorkers = (targetRaw: number) => {
    const targetCount = Math.max(2, Math.min(6, targetRaw));
    while (workers.length < targetCount) {
      const idx = workers.length;
      const intakePos = new THREE.Vector3(-2.05, 0, idx % 2 === 0 ? 0.92 : 1.75);
      const benchPos = new THREE.Vector3(-1.35 + (idx % 2) * 0.48, 0, -0.15);
      const w = createLabScientist(labWorkerMats, intakePos, benchPos, (idx * 0.44) % 1);
      workers.push(w);
      root.add(w.group);
    }
    workers.forEach((w, idx) => {
      w.group.visible = idx < targetCount;
    });
  };
  syncWorkers(2);

  const trays: {
    mesh: THREE.Group;
    x: number;
    stage: 'toSpectrometer' | 'scanning' | 'exiting';
    scanTimer: number;
  }[] = [];
  const sparkles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }[] = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0x45f7df });

  {
    const t1 = createQaqcAssayTrayMesh(stainlessMat, pouchMat, vialStdMat, vialBlankMat, vialDupMat);
    t1.position.set(0.25, beltY + 0.025, convZ);
    root.add(t1);
    trays.push({ mesh: t1, x: 0.25, stage: 'toSpectrometer', scanTimer: 0 });

    const t2 = createQaqcAssayTrayMesh(stainlessMat, pouchMat, vialStdMat, vialBlankMat, vialDupMat);
    t2.position.set(1.95, beltY + 0.025, convZ);
    root.add(t2);
    trays.push({ mesh: t2, x: 1.95, stage: 'scanning', scanTimer: 0 });
  }

  const spawnScanSparkles = () => {
    if (sparkles.length > 20) return;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.position.set(
        1.95 + (Math.random() - 0.5) * 0.55,
        1.25 + Math.random() * 0.3,
        convZ + (Math.random() - 0.5) * 0.3
      );
      root.add(m);
      sparkles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.1,
          1.1 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.0
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
      });
    }
  };

  const update = (dt: number, nowMs: number, params: LabUpdateParams) => {
    if (!root.visible) return;
    const globalMult = params.boostActive ? 2.0 : 1.0;
    const qaqcSpeed = (0.95 + (params.qaqcLevel - 1) * 0.22) * globalMult;
    const scanSpeed = (0.92 + (params.analyzerLevel - 1) * 0.24) * globalMult;
    const beltSpeed = (0.95 + (params.analyzerLevel - 1) * 0.14) * globalMult;

    syncWorkers(params.workerCount);
    applyUpgradeVisualTier(qaqcGroup, params.qaqcLevel);
    applyUpgradeVisualTier(specGroup, params.analyzerLevel);

    const visibleQueue = Math.min(queuePouchSlots.length, Math.max(4, params.labQueue));
    for (let i = 0; i < queuePouchSlots.length; i++) {
      queuePouchSlots[i].visible = i < visibleQueue;
    }

    beltTex.offset.x -= dt * 0.62 * beltSpeed;

    const isScanningAny = trays.some((t) => t.stage === 'scanning');
    scanBeam.position.x = Math.sin(nowMs * 0.0055 * globalMult) * 0.52;
    scanBeamMat.opacity = isScanningAny ? 0.62 + 0.28 * Math.sin(nowMs * 0.018) : 0.24;

    spectrumBars.forEach((bar, idx) => {
      const wave = 0.55 + 0.45 * Math.sin(nowMs * 0.007 * globalMult + idx * 1.7);
      bar.scale.y = isScanningAny ? 0.5 + wave * 1.15 : 0.45 + wave * 0.35;
    });

    for (let i = 0; i < workers.length; i++) {
      const w = workers[i];
      if (!w.group.visible) continue;
      const wSpeed = w.speed * globalMult;

      if (w.phase === 'toIntake') {
        w.t += dt * wSpeed * 0.92;
        w.group.position.lerpVectors(w.benchPos, w.intakePos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.intakePos.x - w.benchPos.x, w.intakePos.z - w.benchPos.z);
        const swing = Math.sin(nowMs * 0.011 * globalMult + w.bobOffset) * 0.42;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -swing * 0.65;
        w.rightArm.rotation.x = swing * 0.65;
        w.group.position.y = Math.abs(Math.sin(nowMs * 0.011 * globalMult + w.bobOffset)) * 0.035;
        if (w.t >= 1) {
          w.phase = 'picking';
          w.t = 0;
        }
      } else if (w.phase === 'picking') {
        w.t += dt * wSpeed * 2.0;
        w.leftArm.rotation.x = -1.0;
        w.rightArm.rotation.x = -1.0;
        w.leftLeg.rotation.x = 0;
        w.rightLeg.rotation.x = 0;
        if (w.t >= 1) {
          w.carriedPouch.visible = true;
          w.phase = 'toQaqc';
          w.t = 0;
        }
      } else if (w.phase === 'toQaqc') {
        w.t += dt * wSpeed * 0.85;
        w.group.position.lerpVectors(w.intakePos, w.benchPos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.benchPos.x - w.intakePos.x, w.benchPos.z - w.intakePos.z);
        const swing = Math.sin(nowMs * 0.01 * globalMult + w.bobOffset) * 0.4;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -1.05;
        w.rightArm.rotation.x = -1.05;
        w.group.position.y = Math.abs(Math.sin(nowMs * 0.01 * globalMult + w.bobOffset)) * 0.032;
        if (w.t >= 1) {
          w.phase = 'preparing';
          w.t = 0;
        }
      } else {
        w.group.rotation.y = Math.PI;
        w.t += dt * qaqcSpeed * 1.15;
        w.leftLeg.rotation.x = 0;
        w.rightLeg.rotation.x = 0;
        w.leftArm.rotation.x = -1.1 + Math.sin(nowMs * 0.02) * 0.15;
        w.rightArm.rotation.x = -1.1 - Math.sin(nowMs * 0.02) * 0.15;
        if (w.t >= 0.5 && w.carriedPouch.visible) {
          w.carriedPouch.visible = false;
          if (trays.length < 4) {
            const tray = createQaqcAssayTrayMesh(
              stainlessMat,
              pouchMat,
              vialStdMat,
              vialBlankMat,
              vialDupMat
            );
            tray.position.set(-0.05, beltY + 0.025, convZ);
            root.add(tray);
            trays.push({ mesh: tray, x: -0.05, stage: 'toSpectrometer', scanTimer: 0 });
          }
        }
        if (w.t >= 1) {
          w.phase = 'toIntake';
          w.t = 0;
        }
      }
    }

    for (let i = trays.length - 1; i >= 0; i--) {
      const tr = trays[i];
      if (tr.stage === 'toSpectrometer') {
        tr.x += dt * beltSpeed * 0.95;
        tr.mesh.position.x = tr.x;
        if (tr.x >= 1.95) {
          tr.x = 1.95;
          tr.mesh.position.x = 1.95;
          tr.stage = 'scanning';
          tr.scanTimer = 0;
        }
      } else if (tr.stage === 'scanning') {
        tr.scanTimer += dt * scanSpeed;
        if (tr.scanTimer >= 1.45) {
          tr.stage = 'exiting';
          tr.x = 2.88;
          tr.mesh.position.x = tr.x;
          spawnScanSparkles();
        }
      } else {
        tr.x += dt * beltSpeed * 0.98;
        tr.mesh.position.x = tr.x;
        if (tr.x >= 3.62) {
          root.remove(tr.mesh);
          disposeTransientGroup(tr.mesh);
          trays.splice(i, 1);
        }
      }
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.life += dt;
      const frac = p.life / p.maxLife;
      if (frac >= 1) {
        root.remove(p.mesh);
        sparkles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(1 - frac * 0.75);
    }
  };

  return { group: root, update };
}
