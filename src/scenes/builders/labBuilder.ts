import * as THREE from 'three';
import {
  applyUpgradeVisualTier,
  createCleanLabBeltTexture,
  createDashedZoneGroup,
  createEmptySlotPad,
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

// ============================================================================
// PHASE 7B: GEOLOGLAR XONASI + SPLIT ERITISH XONASI & TAHLIL XONASI BUILDERS
// ============================================================================

export interface GeologlarUpdateParams {
  geologistCount: number;
  geologistLevel: number;
  qaqcLevel: number;
  boostActive: boolean;
}

export interface GeologlarRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: GeologlarUpdateParams) => void;
}

function createGeoStrataMapTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efe5cf';
  ctx.fillRect(0, 0, w, h);

  // Geological contour & ore vein bands
  const layers = [
    { y: 18, h: 36, c: '#d8b77d' },
    { y: 54, h: 30, c: '#c48f5a' },
    { y: 84, h: 24, c: '#f5b82e' },
    { y: 108, h: 34, c: '#6e8fa3' },
    { y: 142, h: 34, c: '#5d6b78' },
  ];
  layers.forEach((l, i) => {
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(10, l.y + Math.sin(i) * 4);
    ctx.bezierCurveTo(90, l.y - 10, 170, l.y + 12, w - 10, l.y - 4);
    ctx.lineTo(w - 10, l.y + l.h);
    ctx.lineTo(10, l.y + l.h);
    ctx.closePath();
    ctx.fill();
  });

  // Grid & drill-hole crosshairs
  ctx.strokeStyle = 'rgba(42, 34, 26, 0.25)';
  ctx.lineWidth = 1.5;
  for (let x = 24; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, h - 12);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 2.5;
  for (const [cx, cy] of [
    [76, 94],
    [156, 88],
    [206, 102],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#5a3d2b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function buildGeologlarInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.5
): GeologlarRoomInstance {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const oakMat = new THREE.MeshStandardMaterial({ color: 0xb87b3b, roughness: 0.72 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x52606e, roughness: 0.48, metalness: 0.28 });
  const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.52, metalness: 0.16 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.36, metalness: 0.45 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const mapTex = createGeoStrataMapTexture(disposableTextures);

  // Dashed geological survey zone
  const mapZone = createDashedZoneGroup(4.8, 3.6, 0x3b82f6);
  mapZone.position.set(0, 0, -0.4);
  root.add(mapZone);

  // 1. Central Geological Map & Core-Logging Desk
  const mapDesk = new THREE.Group();
  mapDesk.position.set(-0.2, 0, -0.8);

  const legGeo = new THREE.BoxGeometry(0.14, 0.82, 0.14);
  for (const [lx, lz] of [
    [-1.4, -0.85],
    [1.4, -0.85],
    [-1.4, 0.85],
    [1.4, 0.85],
  ]) {
    const leg = new THREE.Mesh(legGeo, darkWoodMat);
    leg.position.set(lx, 0.41, lz);
    leg.castShadow = true;
    mapDesk.add(leg);
  }
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 2.0), oakMat);
  deskTop.position.y = 0.86;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  mapDesk.add(deskTop);

  // Unrolled Geological Strata Map on table
  const mapSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.3),
    new THREE.MeshBasicMaterial({ map: mapTex })
  );
  mapSheet.rotation.x = -Math.PI / 2;
  mapSheet.position.set(-0.42, 0.93, 0.05);
  mapDesk.add(mapSheet);

  // Core Sample Inspection Tray + Brass Magnifier Microscope
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 1.2), darkWoodMat);
  tray.position.set(0.96, 0.98, 0.12);
  tray.castShadow = true;
  mapDesk.add(tray);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.84 });
  for (let i = 0; i < 3; i++) {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.96, 10), rockMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0.74 + i * 0.22, 1.07, 0.12);
    core.castShadow = true;
    mapDesk.add(core);
  }

  const scopeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), steelMat);
  scopeBase.position.set(0.95, 0.96, -0.68);
  mapDesk.add(scopeBase);
  const scopeArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), brassMat);
  scopeArm.position.set(0.95, 1.22, -0.75);
  mapDesk.add(scopeArm);
  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.4, 10), steelMat);
  scopeTube.position.set(0.95, 1.38, -0.62);
  scopeTube.rotation.x = 0.35;
  mapDesk.add(scopeTube);

  root.add(mapDesk);

  // 2. QA/QC Accuracy Control Terminal & Core Catalog Cabinet (North Back)
  const qaStation = new THREE.Group();
  qaStation.position.set(0.0, 0, -3.1);

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.95), cobaltMat);
  cabinet.position.y = 0.45;
  cabinet.castShadow = true;
  qaStation.add(cabinet);
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.09, 1.04), steelMat);
  cabTop.position.y = 0.94;
  qaStation.add(cabTop);

  // Wide QA/QC Telemetry Monitor
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.16), steelMat);
  monStand.position.set(-0.5, 1.12, -0.15);
  qaStation.add(monStand);
  const monFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.78, 0.1), steelMat);
  monFrame.position.set(-0.5, 1.56, -0.14);
  monFrame.castShadow = true;
  qaStation.add(monFrame);
  const monScreen = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.64, 0.04), screenMat);
  monScreen.position.set(-0.5, 1.56, -0.08);
  qaStation.add(monScreen);

  const qaBars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.34, 0.03),
      new THREE.MeshBasicMaterial({ color: i === 3 ? 0xfef08a : 0x6ee7b7 })
    );
    bar.position.set(-0.88 + i * 0.25, 1.5, -0.04);
    qaStation.add(bar);
    qaBars.push(bar);
  }

  // Reference Standard Vials on right of QA/QC desk
  const vialCols = [0xffcf40, 0x38bdf8, 0x34d399];
  vialCols.forEach((col, i) => {
    const v = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.2 })
    );
    v.position.set(0.55 + i * 0.22, 1.15, 0.0);
    qaStation.add(v);
  });

  root.add(qaStation);

  // 3. Dynamic Geologist Actors (1..5) walking between map desk & QA/QC terminal
  const geoVestMat = new THREE.MeshStandardMaterial({ color: 0xc99c5b, roughness: 0.72 });
  const geoShirtMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.75 });
  const geoPantsMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.82 });
  const geoSkinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 });
  const geoHatMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 });
  const clipboardMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.7 });

  interface GeoActor {
    group: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    posA: THREE.Vector3;
    posB: THREE.Vector3;
    t: number;
    dir: 1 | -1;
    pause: number;
    speed: number;
    bobOffset: number;
  }

  const createGeologistActor = (idx: number): GeoActor => {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.25, 6, 10), geoVestMat);
    torso.position.y = 0.56;
    torso.castShadow = true;
    g.add(torso);

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.2), geoShirtMat);
    shoulders.position.y = 0.68;
    g.add(shoulders);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), geoSkinMat);
    head.position.y = 0.91;
    head.castShadow = true;
    g.add(head);

    const hatDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      geoHatMat
    );
    hatDome.position.y = 0.95;
    g.add(hatDome);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.03, 12), geoHatMat);
    hatBrim.position.set(0, 0.94, 0.02);
    g.add(hatBrim);

    const legGeo = new THREE.CapsuleGeometry(0.065, 0.18, 4, 8);
    const leftLeg = new THREE.Mesh(legGeo, geoPantsMat);
    leftLeg.position.set(-0.08, 0.23, 0);
    const rightLeg = new THREE.Mesh(legGeo, geoPantsMat);
    rightLeg.position.set(0.08, 0.23, 0);
    g.add(leftLeg, rightLeg);

    const armGeo = new THREE.CapsuleGeometry(0.048, 0.19, 4, 8);
    const leftArm = new THREE.Mesh(armGeo, geoShirtMat);
    leftArm.position.set(-0.21, 0.62, 0.06);
    leftArm.rotation.x = -0.8;
    const rightArm = new THREE.Mesh(armGeo, geoShirtMat);
    rightArm.position.set(0.21, 0.62, 0.06);
    rightArm.rotation.x = -0.8;
    g.add(leftArm, rightArm);

    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.3), clipboardMat);
    clip.position.set(0, 0.6, 0.26);
    clip.rotation.x = -0.35;
    g.add(clip);

    const spots: [THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(-0.7, 0, 0.85), new THREE.Vector3(-0.9, 0, -2.15)],
      [new THREE.Vector3(0.95, 0, 0.85), new THREE.Vector3(0.75, 0, -2.15)],
      [new THREE.Vector3(-2.15, 0, -0.6), new THREE.Vector3(-2.15, 0, 1.5)],
      [new THREE.Vector3(2.15, 0, -0.7), new THREE.Vector3(2.15, 0, 1.45)],
      [new THREE.Vector3(0.0, 0, 1.55), new THREE.Vector3(0.0, 0, 0.65)],
    ];
    const [posA, posB] = spots[idx % spots.length];
    g.position.copy(posA);
    root.add(g);

    return {
      group: g,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      posA,
      posB,
      t: (idx * 0.37) % 1,
      dir: idx % 2 === 0 ? 1 : -1,
      pause: 0.4 + idx * 0.25,
      speed: 0.72 + (idx % 3) * 0.12,
      bobOffset: idx * 1.3,
    };
  };

  const geologists: GeoActor[] = [];
  for (let i = 0; i < 5; i++) {
    geologists.push(createGeologistActor(i));
  }

  const update = (dt: number, nowMs: number, params: GeologlarUpdateParams) => {
    if (!root.visible) return;
    const mult = params.boostActive ? 2.0 : 1.0;

    applyUpgradeVisualTier(mapDesk, params.geologistLevel);
    applyUpgradeVisualTier(qaStation, params.qaqcLevel);

    qaBars.forEach((bar, idx) => {
      const wave = 0.6 + 0.4 * Math.sin(nowMs * 0.005 * mult + idx * 1.4);
      bar.scale.y = 0.45 + wave * 0.95;
    });

    const visibleCount = Math.max(1, Math.min(5, params.geologistCount));
    geologists.forEach((g, idx) => {
      g.group.visible = idx < visibleCount;
      if (!g.group.visible) return;

      if (g.pause > 0) {
        g.pause -= dt * mult;
        g.leftLeg.rotation.x = 0;
        g.rightLeg.rotation.x = 0;
        g.rightArm.rotation.x = -0.85 + Math.sin(nowMs * 0.015 + g.bobOffset) * 0.14;
        return;
      }

      g.t += dt * g.speed * mult * g.dir;
      if (g.t >= 1) {
        g.t = 1;
        g.dir = -1;
        g.pause = 1.1;
      } else if (g.t <= 0) {
        g.t = 0;
        g.dir = 1;
        g.pause = 1.0;
      }

      const from = g.dir === 1 ? g.posA : g.posB;
      const to = g.dir === 1 ? g.posB : g.posA;
      g.group.position.lerpVectors(g.posA, g.posB, g.t);
      g.group.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);

      const swing = Math.sin(nowMs * 0.01 * mult + g.bobOffset) * 0.42;
      g.leftLeg.rotation.x = swing;
      g.rightLeg.rotation.x = -swing;
      g.group.position.y = Math.abs(swing) * 0.04;
    });
  };

  return { group: root, update };
}

// ============================================================================
// ERITISH XONASI (3 BUYABLE MELTING FURNACE SLOTS + OPERATORS)
// ============================================================================

export interface EritishUpdateParams {
  furnaceLevel: number;
  furnaceSlots: number;
  workerCount: number;
  labQueue: number;
  boostActive: boolean;
}

export interface EritishRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: EritishUpdateParams) => void;
}

export function buildEritishInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.48
): EritishRoomInstance {
  void disposableTextures;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const brickMat = new THREE.MeshStandardMaterial({ color: 0x6b3a2e, roughness: 0.8 });
  const orangeSteelMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.44, metalness: 0.24 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, roughness: 0.48, metalness: 0.36 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ea, roughness: 0.28, metalness: 0.56 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.55 });
  const pouchMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.72 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xffae34,
    emissive: 0xff5a12,
    emissiveIntensity: 1.8,
    roughness: 0.22,
  });
  const moltenGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffd54f,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // 1. Incoming 0.074 mm Pouch Intake Bench (Front-Left)
  const intakeZone = createDashedZoneGroup(2.3, 1.9, 0x2c7a7b);
  intakeZone.position.set(-4.0, 0, 1.85);
  root.add(intakeZone);

  const intakeTable = new THREE.Group();
  intakeTable.position.set(-4.0, 0, 1.85);
  const iBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.35), gunmetalMat);
  iBase.position.y = 0.36;
  iBase.castShadow = true;
  intakeTable.add(iBase);
  const iTop = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.1, 1.46), stainlessMat);
  iTop.position.y = 0.77;
  intakeTable.add(iTop);
  root.add(intakeTable);

  const queuePouches: THREE.Group[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const p = createSealedPouchMesh(pouchMat, tealMat, amberMat);
      p.position.set(-4.48 + col * 0.48, 0.83, 1.56 + row * 0.54);
      root.add(p);
      queuePouches.push(p);
    }
  }

  // 2. Three Buyable Melting Furnace Slots along Back/North Row (X = -3.6, 0.0, +3.6, Z = -1.65)
  const furnaceSlotXs = [-3.6, 0.0, 3.6];
  const furnaceZ = -1.65;

  const furnaces: {
    group: THREE.Group;
    emptyPad: THREE.Group;
    glowMesh: THREE.Mesh;
    x: number;
  }[] = [];

  furnaceSlotXs.forEach((fx) => {
    const emptyPad = createEmptySlotPad(2.45, 2.25, 0xe86a24);
    emptyPad.position.set(fx, 0, furnaceZ);
    root.add(emptyPad);

    const fg = new THREE.Group();
    fg.position.set(fx, 0, furnaceZ);

    const fZone = createDashedZoneGroup(2.55, 2.3, 0xe86a24);
    fg.add(fZone);

    // Refractory plinth + heavy industrial melting furnace chamber
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.48, 1.75), gunmetalMat);
    base.position.y = 0.24;
    base.castShadow = true;
    fg.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.42, 1.56), orangeSteelMat);
    body.position.y = 1.19;
    body.castShadow = true;
    fg.add(body);

    const brickFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.14), brickMat);
    brickFrame.position.set(0, 1.1, 0.78);
    fg.add(brickFrame);

    // Glowing 1100°C Fire-Assay Molten Window
    const glowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.58, 0.08), emberMat.clone());
    glowMesh.position.set(0, 1.1, 0.84);
    fg.add(glowMesh);

    // Top heat hood + stainless chimney flue
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 1.62), gunmetalMat);
    hood.position.y = 2.01;
    hood.castShadow = true;
    fg.add(hood);

    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.95, 12), stainlessMat);
    flue.position.set(0, 2.55, -0.2);
    flue.castShadow = true;
    fg.add(flue);

    // Side temperature gauge panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.42), gunmetalMat);
    panel.position.set(0.98, 1.25, 0.25);
    fg.add(panel);

    root.add(fg);
    furnaces.push({ group: fg, emptyPad, glowMesh, x: fx });
  });

  // 3. Crucible Cooling & Transfer Table (Front-Right, adjacent to Tahlil pass-through door)
  const coolZone = createDashedZoneGroup(2.35, 1.85, 0xf5b82e);
  coolZone.position.set(4.0, 0, 1.85);
  root.add(coolZone);

  const coolTable = new THREE.Group();
  coolTable.position.set(4.0, 0, 1.85);
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 1.3), gunmetalMat);
  cBase.position.y = 0.36;
  cBase.castShadow = true;
  coolTable.add(cBase);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.1, 1.42), stainlessMat);
  cTop.position.y = 0.77;
  coolTable.add(cTop);

  // Glowing molten assay crucibles cooling on table
  for (let i = 0; i < 4; i++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 10), brickMat);
    cup.position.set(-0.55 + i * 0.36, 0.92, -0.15);
    cup.castShadow = true;
    coolTable.add(cup);
    const molten = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), moltenGoldMat);
    molten.position.set(-0.55 + i * 0.36, 1.02, -0.15);
    coolTable.add(molten);
  }
  root.add(coolTable);

  // 4. Furnace Operators (2..6) in orange-accented heat suits
  const opSuitMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.72 });
  const opApronMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.55 });
  const opHelmetMat = new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.4 });
  const opVisorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.3 });
  const opSkinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 });

  interface FurnaceOperator {
    group: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    carriedCrucible: THREE.Mesh;
    phase: 'toIntake' | 'toFurnace' | 'smelting' | 'toCool';
    t: number;
    targetSlotIdx: number;
    speed: number;
    bobOffset: number;
  }

  const createOperator = (idx: number): FurnaceOperator => {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 6, 10), opSuitMat);
    torso.position.y = 0.56;
    torso.castShadow = true;
    g.add(torso);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), opApronMat);
    apron.position.set(0, 0.52, 0.15);
    g.add(apron);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), opSkinMat);
    head.position.y = 0.9;
    head.castShadow = true;
    g.add(head);

    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
      opHelmetMat
    );
    helm.position.y = 0.94;
    g.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), opVisorMat);
    visor.position.set(0, 0.9, 0.12);
    g.add(visor);

    const legGeo = new THREE.CapsuleGeometry(0.064, 0.18, 4, 8);
    const leftLeg = new THREE.Mesh(legGeo, opSuitMat);
    leftLeg.position.set(-0.08, 0.23, 0);
    const rightLeg = new THREE.Mesh(legGeo, opSuitMat);
    rightLeg.position.set(0.08, 0.23, 0);
    g.add(leftLeg, rightLeg);

    const armGeo = new THREE.CapsuleGeometry(0.05, 0.19, 4, 8);
    const leftArm = new THREE.Mesh(armGeo, opSuitMat);
    leftArm.position.set(-0.21, 0.62, 0);
    const rightArm = new THREE.Mesh(armGeo, opSuitMat);
    rightArm.position.set(0.21, 0.62, 0);
    g.add(leftArm, rightArm);

    const carriedCrucible = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.18, 8), moltenGoldMat);
    carriedCrucible.position.set(0, 0.58, 0.28);
    carriedCrucible.visible = false;
    g.add(carriedCrucible);

    g.position.set(-2.5 + idx * 0.9, 0, 0.55);
    root.add(g);

    return {
      group: g,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      carriedCrucible,
      phase: idx % 2 === 0 ? 'toFurnace' : 'toIntake',
      t: (idx * 0.31) % 1,
      targetSlotIdx: idx % 3,
      speed: 1.15 + (idx % 3) * 0.14,
      bobOffset: idx * 1.4,
    };
  };

  const operators: FurnaceOperator[] = [];
  for (let i = 0; i < 6; i++) {
    operators.push(createOperator(i));
  }

  // Rising Heat Ember Particles
  const embers: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }[] = [];
  const emberGeo = new THREE.OctahedronGeometry(0.06, 0);
  const emberParticleMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  let emberTimer = 0;

  const intakePt = new THREE.Vector3(-2.6, 0, 1.5);
  const coolPt = new THREE.Vector3(2.6, 0, 1.5);
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();

  const update = (dt: number, nowMs: number, params: EritishUpdateParams) => {
    if (!root.visible) return;
    const mult = params.boostActive ? 2.0 : 1.0;
    const activeSlots = Math.max(1, Math.min(3, params.furnaceSlots));
    const smeltSpeed = (0.95 + (params.furnaceLevel - 1) * 0.22) * mult;

    furnaces.forEach((f, idx) => {
      const unlocked = idx < activeSlots;
      f.group.visible = unlocked;
      f.emptyPad.visible = !unlocked;
      if (unlocked) {
        applyUpgradeVisualTier(f.group, params.furnaceLevel);
        const mat = f.glowMesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.45 + Math.sin(nowMs * 0.008 * mult + idx * 1.9) * 0.45;
      }
    });

    const visiblePouches = Math.min(queuePouches.length, Math.max(2, params.labQueue));
    queuePouches.forEach((p, i) => {
      p.visible = i < visiblePouches;
    });

    const visibleOps = Math.max(2, Math.min(6, params.workerCount));
    operators.forEach((op, idx) => {
      op.group.visible = idx < visibleOps;
      if (!op.group.visible) return;

      const slotIdx = idx % activeSlots;
      const furnacePt = new THREE.Vector3(furnaceSlotXs[slotIdx], 0, -0.05);
      const wSpeed = op.speed * mult;

      if (op.phase === 'toIntake') {
        op.carriedCrucible.visible = false;
        tmpStart.copy(coolPt);
        tmpEnd.copy(intakePt);
        op.t += dt * wSpeed * 0.65;
        op.group.position.lerpVectors(tmpStart, tmpEnd, Math.min(1, op.t));
        op.group.rotation.y = Math.atan2(tmpEnd.x - tmpStart.x, tmpEnd.z - tmpStart.z);
        const swing = Math.sin(nowMs * 0.011 * mult + op.bobOffset) * 0.42;
        op.leftLeg.rotation.x = swing;
        op.rightLeg.rotation.x = -swing;
        op.leftArm.rotation.x = -swing * 0.6;
        op.rightArm.rotation.x = swing * 0.6;
        if (op.t >= 1) {
          op.phase = 'toFurnace';
          op.t = 0;
        }
      } else if (op.phase === 'toFurnace') {
        tmpStart.copy(intakePt);
        tmpEnd.copy(furnacePt);
        op.t += dt * wSpeed * 0.72;
        op.group.position.lerpVectors(tmpStart, tmpEnd, Math.min(1, op.t));
        op.group.rotation.y = Math.atan2(tmpEnd.x - tmpStart.x, tmpEnd.z - tmpStart.z);
        const swing = Math.sin(nowMs * 0.011 * mult + op.bobOffset) * 0.42;
        op.leftLeg.rotation.x = swing;
        op.rightLeg.rotation.x = -swing;
        op.leftArm.rotation.x = -0.95;
        op.rightArm.rotation.x = -0.95;
        if (op.t >= 1) {
          op.phase = 'smelting';
          op.t = 0;
        }
      } else if (op.phase === 'smelting') {
        op.group.rotation.y = Math.PI;
        op.t += dt * smeltSpeed * 0.9;
        op.leftLeg.rotation.x = 0;
        op.rightLeg.rotation.x = 0;
        op.leftArm.rotation.x = -1.05 + Math.sin(nowMs * 0.018 + op.bobOffset) * 0.18;
        op.rightArm.rotation.x = -1.05 - Math.sin(nowMs * 0.018 + op.bobOffset) * 0.18;
        if (op.t >= 1) {
          op.carriedCrucible.visible = true;
          op.phase = 'toCool';
          op.t = 0;
        }
      } else {
        tmpStart.copy(furnacePt);
        tmpEnd.copy(coolPt);
        op.t += dt * wSpeed * 0.72;
        op.group.position.lerpVectors(tmpStart, tmpEnd, Math.min(1, op.t));
        op.group.rotation.y = Math.atan2(tmpEnd.x - tmpStart.x, tmpEnd.z - tmpStart.z);
        const swing = Math.sin(nowMs * 0.011 * mult + op.bobOffset) * 0.42;
        op.leftLeg.rotation.x = swing;
        op.rightLeg.rotation.x = -swing;
        op.leftArm.rotation.x = -1.05;
        op.rightArm.rotation.x = -1.05;
        if (op.t >= 1) {
          op.carriedCrucible.visible = false;
          op.phase = 'toIntake';
          op.t = 0;
        }
      }
    });

    emberTimer -= dt * mult;
    if (emberTimer <= 0 && embers.length < 18) {
      emberTimer = 0.28;
      const pickSlot = Math.floor(Math.random() * activeSlots);
      const m = new THREE.Mesh(emberGeo, emberParticleMat);
      m.position.set(
        furnaceSlotXs[pickSlot] + (Math.random() - 0.5) * 0.35,
        2.95,
        furnaceZ - 0.2 + (Math.random() - 0.5) * 0.25
      );
      root.add(m);
      embers.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.95 + Math.random() * 0.45, (Math.random() - 0.5) * 0.3),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
      });
    }

    for (let i = embers.length - 1; i >= 0; i--) {
      const p = embers[i];
      p.life += dt;
      const frac = p.life / p.maxLife;
      if (frac >= 1) {
        root.remove(p.mesh);
        embers.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(1 - frac * 0.78);
    }
  };

  return { group: root, update };
}

// ============================================================================
// TAHLIL XONASI (3 BUYABLE ANALYTICAL SPECTROMETER SLOTS + SCIENTISTS)
// ============================================================================

export interface TahlilUpdateParams {
  qaqcLevel: number;
  analyzerLevel: number;
  analyzerSlots: number;
  workerCount: number;
  boostActive: boolean;
}

export interface TahlilRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: TahlilUpdateParams) => void;
}

export function buildTahlilInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.48
): TahlilRoomInstance {
  void disposableTextures;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x2c7a7b, roughness: 0.56, metalness: 0.14 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, roughness: 0.48, metalness: 0.34 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ea, roughness: 0.26, metalness: 0.56 });
  const shieldGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa6ecfa,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
  });
  const pouchMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.72 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38 });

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

  // 1. Three Buyable Spectrometer Slots along Back/North Row (X = -3.6, 0.0, +3.6, Z = -1.65)
  const specSlotXs = [-3.6, 0.0, 3.6];
  const specZ = -1.65;

  const spectrometers: {
    group: THREE.Group;
    emptyPad: THREE.Group;
    scanBeam: THREE.Mesh;
    scanBeamMat: THREE.MeshBasicMaterial;
    spectrumBars: THREE.Mesh[];
  }[] = [];

  specSlotXs.forEach((sx) => {
    const emptyPad = createEmptySlotPad(2.45, 2.25, 0x2c7a7b);
    emptyPad.position.set(sx, 0, specZ);
    root.add(emptyPad);

    const sg = new THREE.Group();
    sg.position.set(sx, 0, specZ);

    const sZone = createDashedZoneGroup(2.55, 2.3, 0x2c7a7b);
    sg.add(sZone);

    const sBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.76, 1.56), gunmetalMat);
    sBase.position.y = 0.38;
    sBase.castShadow = true;
    sg.add(sBase);

    const sBack = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.48, 0.72), tealWallMat);
    sBack.position.set(0, 1.48, -0.4);
    sBack.castShadow = true;
    sg.add(sBack);

    const sTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.2, 1.62), gunmetalMat);
    sTop.position.set(0, 2.24, 0);
    sTop.castShadow = true;
    sg.add(sTop);

    const chamberGlass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.88, 0.06), shieldGlassMat);
    chamberGlass.position.set(0, 1.2, 0.72);
    sg.add(chamberGlass);

    const scanStage = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 0.78), stainlessMat);
    scanStage.position.set(0, 0.81, 0.14);
    sg.add(scanStage);

    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38f9e4,
      transparent: true,
      opacity: 0.72,
    });
    const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.04, 0.7), scanBeamMat);
    scanBeam.position.set(0, 1.38, 0.16);
    sg.add(scanBeam);

    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.12), gunmetalMat);
    screenFrame.position.set(0, 1.92, 0.78);
    screenFrame.rotation.x = -0.18;
    sg.add(screenFrame);

    const screenBg = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.4, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x0d1b24, emissive: 0x0b2a34, emissiveIntensity: 0.8 })
    );
    screenBg.position.set(0, 1.92, 0.83);
    screenBg.rotation.x = -0.18;
    sg.add(screenBg);

    const barColors = [0xffcf40, 0xf97316, 0x60a5fa, 0x34d399];
    const spectrumBars: THREE.Mesh[] = [];
    barColors.forEach((col, bIdx) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.22, 0.04),
        new THREE.MeshBasicMaterial({ color: col })
      );
      bar.position.set(-0.3 + bIdx * 0.2, 1.9, 0.86);
      bar.rotation.x = -0.18;
      sg.add(bar);
      spectrumBars.push(bar);
    });

    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.95, 12), stainlessMat);
    exhaustPipe.position.set(0, 2.8, -0.28);
    exhaustPipe.castShadow = true;
    sg.add(exhaustPipe);

    root.add(sg);
    spectrometers.push({ group: sg, emptyPad, scanBeam, scanBeamMat, spectrumBars });
  });

  // 2. QA/QC Standart/Blank/Dublikat Prep Bench (Front-Left, near Eritish pass-through)
  const qaqcZone = createDashedZoneGroup(2.55, 1.85, 0x3b82f6);
  qaqcZone.position.set(-3.8, 0, 1.85);
  root.add(qaqcZone);

  const qaqcBench = new THREE.Group();
  qaqcBench.position.set(-3.8, 0, 1.85);
  const qbBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.74, 1.3), tealWallMat);
  qbBase.position.y = 0.37;
  qbBase.castShadow = true;
  qaqcBench.add(qbBase);
  const qbTop = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.1, 1.4), stainlessMat);
  qbTop.position.y = 0.79;
  qaqcBench.add(qbTop);

  [vialStdMat, vialBlankMat, vialDupMat].forEach((mat, idx) => {
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.22), gunmetalMat);
    holder.position.set(-0.56 + idx * 0.56, 0.88, -0.18);
    qaqcBench.add(holder);
    for (let j = -1; j <= 1; j++) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.28, 8), mat);
      v.position.set(-0.56 + idx * 0.56 + j * 0.12, 1.02, -0.18);
      qaqcBench.add(v);
    }
  });
  root.add(qaqcBench);

  // 3. Certified Assay Results Monitoring Desk (Front-Right)
  const certZone = createDashedZoneGroup(2.35, 1.85, 0xf5b82e);
  certZone.position.set(3.8, 0, 1.85);
  root.add(certZone);

  const certTable = new THREE.Group();
  certTable.position.set(3.8, 0, 1.85);
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.25), gunmetalMat);
  cBase.position.y = 0.36;
  cBase.castShadow = true;
  certTable.add(cBase);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 1.36), stainlessMat);
  cTop.position.y = 0.765;
  certTable.add(cTop);
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.08), gunmetalMat);
  monitor.position.set(-0.32, 1.12, -0.2);
  monitor.rotation.y = -0.25;
  certTable.add(monitor);
  const monScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.35, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.85 })
  );
  monScreen.position.set(-0.31, 1.12, -0.16);
  monScreen.rotation.y = -0.25;
  certTable.add(monScreen);
  const certStack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.32), amberMat);
  certStack.position.set(0.42, 0.89, 0.14);
  certTable.add(certStack);
  root.add(certTable);

  // 4. White-Coat Analytical Scientists (2..6) tending active spectrometers
  const sciMats = {
    coat: new THREE.MeshStandardMaterial({ color: 0xf5f8fc, roughness: 0.72 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.8 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x362d26, roughness: 0.85 }),
    gloves: new THREE.MeshStandardMaterial({ color: 0x2f80ed, roughness: 0.42 }),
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

  const scientists: LabScientistActor[] = [];
  for (let i = 0; i < 6; i++) {
    const startIntake = new THREE.Vector3(-2.35, 0, 1.45);
    const startBench = new THREE.Vector3(specSlotXs[i % 3], 0, 0.05);
    const actor = createLabScientist(sciMats, startIntake, startBench, (i * 0.33) % 1);
    scientists.push(actor);
    root.add(actor.group);
  }

  const update = (dt: number, nowMs: number, params: TahlilUpdateParams) => {
    if (!root.visible) return;
    const mult = params.boostActive ? 2.0 : 1.0;
    const activeSlots = Math.max(1, Math.min(3, params.analyzerSlots));
    const qaqcSpeed = (0.95 + (params.qaqcLevel - 1) * 0.22) * mult;

    applyUpgradeVisualTier(qaqcBench, params.qaqcLevel);

    spectrometers.forEach((sp, idx) => {
      const unlocked = idx < activeSlots;
      sp.group.visible = unlocked;
      sp.emptyPad.visible = !unlocked;
      if (unlocked) {
        applyUpgradeVisualTier(sp.group, params.analyzerLevel);
        sp.scanBeam.position.x = Math.sin(nowMs * 0.0055 * mult + idx * 1.4) * 0.52;
        sp.scanBeamMat.opacity = 0.58 + 0.3 * Math.sin(nowMs * 0.016 + idx);
        sp.spectrumBars.forEach((bar, bIdx) => {
          const wave = 0.55 + 0.45 * Math.sin(nowMs * 0.007 * mult + bIdx * 1.7 + idx);
          bar.scale.y = 0.5 + wave * 1.1;
        });
      }
    });

    const visibleSci = Math.max(2, Math.min(6, params.workerCount));
    scientists.forEach((w, idx) => {
      w.group.visible = idx < visibleSci;
      if (!w.group.visible) return;

      const slotIdx = idx % activeSlots;
      w.benchPos.set(specSlotXs[slotIdx], 0, 0.05);
      const wSpeed = w.speed * mult;

      if (w.phase === 'toIntake') {
        w.t += dt * wSpeed * 0.72;
        w.group.position.lerpVectors(w.benchPos, w.intakePos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.intakePos.x - w.benchPos.x, w.intakePos.z - w.benchPos.z);
        const swing = Math.sin(nowMs * 0.011 * mult + w.bobOffset) * 0.42;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -swing * 0.65;
        w.rightArm.rotation.x = swing * 0.65;
        if (w.t >= 1) {
          w.phase = 'picking';
          w.t = 0;
        }
      } else if (w.phase === 'picking') {
        w.t += dt * wSpeed * 1.8;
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
        w.t += dt * wSpeed * 0.72;
        w.group.position.lerpVectors(w.intakePos, w.benchPos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.benchPos.x - w.intakePos.x, w.benchPos.z - w.intakePos.z);
        const swing = Math.sin(nowMs * 0.01 * mult + w.bobOffset) * 0.4;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -1.05;
        w.rightArm.rotation.x = -1.05;
        if (w.t >= 1) {
          w.phase = 'preparing';
          w.t = 0;
        }
      } else {
        w.group.rotation.y = Math.PI;
        w.t += dt * qaqcSpeed * 0.95;
        w.leftLeg.rotation.x = 0;
        w.rightLeg.rotation.x = 0;
        w.leftArm.rotation.x = -1.1 + Math.sin(nowMs * 0.02 + w.bobOffset) * 0.15;
        w.rightArm.rotation.x = -1.1 - Math.sin(nowMs * 0.02 + w.bobOffset) * 0.15;
        if (w.t >= 0.5 && w.carriedPouch.visible) {
          w.carriedPouch.visible = false;
        }
        if (w.t >= 1) {
          w.phase = 'toIntake';
          w.t = 0;
        }
      }
    });
  };

  return { group: root, update };
}
