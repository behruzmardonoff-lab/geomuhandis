import * as THREE from 'three';
import {
  applyUpgradeVisualTier,
  createBeltTexture,
  createCrushedGravelTrayMesh,
  createDashedZoneGroup,
  createEmptySlotPad,
  createHazardStripeTexture,
  createPallet,
  createSealedPouchMesh,
  disposeTransientGroup,
} from './shared';

export interface MaydalashUpdateParams {
  crusherLevel: number;
  crusherSlots: number;
  pulverizerLevel: number;
  pulverizerSlots: number;
  workerCount: number;
  driedQueue: number;
  duplicateCount: number;
  boostActive: boolean;
}

export interface MaydalashRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: MaydalashUpdateParams) => void;
}

interface MaskedWorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedTray: THREE.Group;
  phase: 'toPallet' | 'picking' | 'toConveyor' | 'placing';
  t: number;
  speed: number;
  bobOffset: number;
  palletPos: THREE.Vector3;
  dropPos: THREE.Vector3;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  kind: 'chip' | 'powder';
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
): MaskedWorkerActor {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.24, 6, 10), mats.overalls);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), mats.shirt);
  shoulders.position.y = 0.67;
  shoulders.castShadow = true;
  group.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), mats.skin);
  head.position.y = 0.9;
  head.castShadow = true;
  group.add(head);

  // Crisp white dust respirator mask across lower face
  const maskCup = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.088, 0.095), mats.mask);
  maskCup.position.set(0, 0.865, 0.105);
  maskCup.castShadow = true;
  group.add(maskCup);

  const maskStrap = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.024, 0.12), mats.mask);
  maskStrap.position.set(0, 0.875, 0.035);
  group.add(maskStrap);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.helmet
  );
  dome.position.y = 0.94;
  dome.castShadow = true;
  group.add(dome);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.032, 12), mats.helmet);
  brim.position.set(0, 0.935, 0.025);
  group.add(brim);

  const legGeo = new THREE.CapsuleGeometry(0.068, 0.18, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, mats.overalls);
  leftLeg.position.set(-0.085, 0.24, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.overalls);
  rightLeg.position.set(0.085, 0.24, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const bootGeo = new THREE.BoxGeometry(0.11, 0.08, 0.17);
  const lBoot = new THREE.Mesh(bootGeo, mats.boots);
  lBoot.position.set(0, -0.14, 0.03);
  leftLeg.add(lBoot);
  const rBoot = new THREE.Mesh(bootGeo, mats.boots);
  rBoot.position.set(0, -0.14, 0.03);
  rightLeg.add(rBoot);

  const armGeo = new THREE.CapsuleGeometry(0.052, 0.2, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, mats.shirt);
  leftArm.position.set(-0.22, 0.62, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, mats.shirt);
  rightArm.position.set(0.22, 0.62, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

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
  pouchPaperMat: THREE.Material
) {
  const g = new THREE.Group();

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.18), steelMat);
  deck.position.set(0, 0.28, 0);
  deck.castShadow = true;
  g.add(deck);

  const bumperFront = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.09), yellowMat);
  bumperFront.position.set(0, 0.27, 0.58);
  g.add(bumperFront);
  const bumperBack = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.09), yellowMat);
  bumperBack.position.set(0, 0.27, -0.58);
  g.add(bumperBack);

  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.68), tealMat);
  battery.position.set(0, 0.19, -0.08);
  battery.castShadow = true;
  g.add(battery);

  const postGeo = new THREE.BoxGeometry(0.055, 0.72, 0.055);
  for (const px of [-0.34, 0.34]) {
    const p = new THREE.Mesh(postGeo, steelMat);
    p.position.set(px, 0.68, -0.48);
    p.castShadow = true;
    g.add(p);
  }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.07), yellowMat);
  handle.position.set(0, 1.02, -0.48);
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

  const railGeo = new THREE.BoxGeometry(0.045, 0.18, 0.88);
  for (const rx of [-0.38, 0.38]) {
    const r = new THREE.Mesh(railGeo, tealMat);
    r.position.set(rx, 0.43, 0.05);
    g.add(r);
  }

  const carriedPouchStack = new THREE.Group();
  carriedPouchStack.position.set(0, 0.35, 0.08);
  for (let i = 0; i < 3; i++) {
    const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
    pouch.position.set(i % 2 === 0 ? -0.03 : 0.03, i * 0.13, 0);
    pouch.scale.set(1.2, 1.1, 1.3);
    carriedPouchStack.add(pouch);
  }
  carriedPouchStack.visible = false;
  g.add(carriedPouchStack);

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-0.43, 0.155, 0.36],
    [0.43, 0.155, 0.36],
    [-0.43, 0.155, -0.36],
    [0.43, 0.155, -0.36],
  ] as [number, number, number][]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  return { group: g, carriedPouchStack, wheels };
}

export function buildMaydalashInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.48
): MaydalashRoomInstance {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const beltTexMain = createBeltTexture(disposableTextures, 4);
  const beltTexSide = createBeltTexture(disposableTextures, 2.2);
  beltTexSide.rotation = Math.PI / 2;
  beltTexSide.center.set(0.5, 0.5);
  const hazardTex = createHazardStripeTexture(disposableTextures, 3);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.56, metalness: 0.24 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x424d5a, roughness: 0.54, metalness: 0.3 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd4dde6, roughness: 0.28, metalness: 0.58 });
  const stainlessDarkMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.38, metalness: 0.52 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.12 });
  const conveyorGreenMat = new THREE.MeshStandardMaterial({ map: beltTexMain, roughness: 0.72, metalness: 0.06 });
  const conveyorSideGreenMat = new THREE.MeshStandardMaterial({ map: beltTexSide, roughness: 0.72, metalness: 0.06 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x1f8b8d, roughness: 0.44, metalness: 0.18 });
  const tealDarkMat = new THREE.MeshStandardMaterial({ color: 0x17686a, roughness: 0.5, metalness: 0.22 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0xb98552, roughness: 0.78, metalness: 0.02 });
  const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x855c34, roughness: 0.85, metalness: 0.02 });
  const rackBlueMat = new THREE.MeshStandardMaterial({ color: 0x3170bc, roughness: 0.5, metalness: 0.16 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x767c82, roughness: 0.9, metalness: 0.04 });
  const chipRockMat = new THREE.MeshStandardMaterial({ color: 0x8d9398, roughness: 0.88, metalness: 0.05 });
  const driedCrateMat = new THREE.MeshStandardMaterial({ color: 0xcf9050, roughness: 0.72, metalness: 0.04 });
  const pouchPaperMat = new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.74, metalness: 0.02 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62, metalness: 0.05 });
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

  // --- Overhead Dust-Extraction Ducting + Teal Cyclone Collector ---
  const dustDuct = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 10.6, 10),
    stainlessDarkMat
  );
  dustDuct.rotation.z = Math.PI / 2;
  dustDuct.position.set(0.0, 2.8, -3.85);
  root.add(dustDuct);

  const cycloneBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.0, 12), tealDarkMat);
  cycloneBody.position.set(-5.35, 1.78, -3.55);
  cycloneBody.castShadow = true;
  root.add(cycloneBody);
  const cycloneCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.74, 12), tealMat);
  cycloneCone.rotation.x = Math.PI;
  cycloneCone.position.set(-5.35, 0.9, -3.55);
  cycloneCone.castShadow = true;
  root.add(cycloneCone);
  const cyclonePipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.75, 10),
    stainlessDarkMat
  );
  cyclonePipe.position.set(-5.35, 2.55, -3.7);
  root.add(cyclonePipe);

  // --- Safety-Yellow & Teal Dashed Floor Zones ---
  const inputZone = createDashedZoneGroup(1.85, 2.75);
  inputZone.position.set(-5.45, 0, 0.95);
  root.add(inputZone);

  const splitterZone = createDashedZoneGroup(1.8, 1.8);
  splitterZone.position.set(0.0, 0, -0.1);
  root.add(splitterZone);

  const dockZone = createDashedZoneGroup(2.55, 1.55);
  dockZone.position.set(0.0, 0, 3.1);
  root.add(dockZone);

  const dockStrip = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.025, 0.2), hazardMat);
  dockStrip.position.set(0.0, 0.015, 3.8);
  root.add(dockStrip);

  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10);
  for (const bx of [-1.18, 1.18]) {
    const b = new THREE.Mesh(bollardGeo, yellowMat);
    b.position.set(bx, 0.31, 3.68);
    b.castShadow = true;
    root.add(b);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.12, 10), gunmetalMat);
    bCap.position.set(bx, 0.52, 3.68);
    root.add(bCap);
  }

  const dockBin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.52), rackBlueMat);
  dockBin.position.set(-0.72, 0.2, 3.3);
  dockBin.castShadow = true;
  root.add(dockBin);
  const dockBinLid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.56), tealMat);
  dockBinLid.position.set(-0.72, 0.42, 3.3);
  root.add(dockBinLid);

  // --- 1. Input Pallets Stacked with Dried Core Trays (Far Left) ---
  const palletA = createPallet(oakMat, darkOakMat);
  palletA.position.set(-5.45, 0, 0.32);
  root.add(palletA);

  const palletB = createPallet(oakMat, darkOakMat);
  palletB.position.set(-5.45, 0, 1.58);
  root.add(palletB);

  const queueCrateSlots: THREE.Group[] = [];
  for (let layer = 0; layer < 2; layer++) {
    for (const cz of [0.32, 1.58]) {
      for (const ox of [-0.26, 0.26]) {
        for (const oz of [-0.2, 0.2]) {
          const crate = createDriedCoreSampleMesh(driedCrateMat, rockMat);
          crate.position.set(-5.45 + ox, 0.18 + layer * 0.2, cz + oz);
          crate.scale.setScalar(0.96);
          crate.visible = false;
          root.add(crate);
          queueCrateSlots.push(crate);
        }
      }
    }
  }

  // --- 2. Emerald-Green Conveyors: Left Crushers -> Center Bo‘lgich -> Right Pulverizers ---
  const beltY = 0.78;
  const convZ = -0.1;
  const leftCrusherX = -3.55;
  const rightPulvX = 3.55;
  const slotZs = [convZ, -2.1, 1.9] as const;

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
    root.add(frame);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, widthZ), mat);
    belt.position.set(cx, beltY, zCenter);
    belt.receiveShadow = true;
    root.add(belt);

    const legGeo = new THREE.BoxGeometry(0.1, beltY - 0.1, 0.1);
    const legPositionsX = len > 2.0 ? [xStart + 0.18, cx, xEnd - 0.18] : [xStart + 0.18, xEnd - 0.18];
    for (const lx of legPositionsX) {
      for (const lz of [zCenter - widthZ / 2, zCenter + widthZ / 2]) {
        const leg = new THREE.Mesh(legGeo, gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, lz);
        root.add(leg);
      }
    }
  };

  // Main Left -> Center -> Right trunk conveyors
  addConveyorSegment(-4.65, -0.58, convZ, 0.72, conveyorGreenMat);
  addConveyorSegment(0.58, 2.65, convZ, 0.72, conveyorGreenMat);
  addConveyorSegment(4.45, 5.45, convZ, 0.68, conveyorGreenMat);

  // Left crusher collector cross-belt & Right pulverizer distributor cross-belt
  for (const bx of [-2.35, 2.35]) {
    const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 4.35), steelMat);
    cFrame.position.set(bx, beltY - 0.08, convZ);
    cFrame.castShadow = true;
    root.add(cFrame);
    const cBelt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 4.25), conveyorSideGreenMat);
    cBelt.position.set(bx, beltY, convZ);
    root.add(cBelt);
  }

  // Side conveyor from Center Riffle Splitter back to North Dublikat Rack
  const sideLen = 2.15;
  const sideZCenter = -1.65;
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, sideLen), steelMat);
  sideFrame.position.set(0.0, beltY - 0.08, sideZCenter);
  sideFrame.castShadow = true;
  root.add(sideFrame);

  const sideBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, sideLen), conveyorSideGreenMat);
  sideBeltMesh.position.set(0.0, beltY, sideZCenter);
  root.add(sideBeltMesh);

  const exitPallet = createPallet(oakMat, darkOakMat);
  exitPallet.position.set(5.4, 0, 1.15);
  root.add(exitPallet);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.9), stainlessDarkMat);
  chute.position.set(5.38, 0.56, 0.52);
  chute.rotation.x = 0.42;
  chute.castShadow = true;
  root.add(chute);

  // --- 3. LEFT SIDE: 3 Expandable `crusherSlots` (2–3 mm Jaw Crushers) ---
  const buildJawCrusherUnit = (cx: number, cz: number) => {
    const crusherGroup = new THREE.Group();
    crusherGroup.position.set(cx, 0, cz);

    const crusherLegGeo = new THREE.BoxGeometry(1.28, 0.82, 0.24);
    for (const lz of [-0.52, 0.52]) {
      const sideBase = new THREE.Mesh(crusherLegGeo, gunmetalMat);
      sideBase.position.set(0, 0.41, lz);
      sideBase.castShadow = true;
      crusherGroup.add(sideBase);
    }

    const chamber = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.84, 1.14), gunmetalMat);
    chamber.position.set(0, 1.2, 0);
    chamber.castShadow = true;
    crusherGroup.add(chamber);

    const crusherBand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.05), hazardMat);
    crusherBand.position.set(0, 0.9, 0.58);
    crusherGroup.add(crusherBand);

    const hopperWalls = [
      { pos: [0, 1.84, -0.4], size: [1.24, 0.48, 0.1], rotX: -0.22 },
      { pos: [0, 1.84, 0.4], size: [1.24, 0.48, 0.1], rotX: 0.22 },
      { pos: [-0.56, 1.84, 0], size: [0.1, 0.48, 0.9], rotZ: 0.22 },
      { pos: [0.56, 1.84, 0], size: [0.1, 0.48, 0.9], rotZ: -0.22 },
    ] as const;
    for (const hw of hopperWalls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(hw.size[0], hw.size[1], hw.size[2]), yellowMat);
      m.position.set(hw.pos[0], hw.pos[1], hw.pos[2]);
      if ('rotX' in hw) m.rotation.x = hw.rotX;
      if ('rotZ' in hw) m.rotation.z = hw.rotZ;
      m.castShadow = true;
      crusherGroup.add(m);
    }

    const fixedJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.66), steelMat);
    fixedJaw.position.set(-0.32, 1.66, 0);
    fixedJaw.rotation.z = -0.18;
    crusherGroup.add(fixedJaw);

    const shakingJaw = new THREE.Group();
    shakingJaw.position.set(0.26, 1.66, 0);
    const jawSlab = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.66), stainlessMat);
    jawSlab.castShadow = true;
    shakingJaw.add(jawSlab);
    for (let r = -2; r <= 2; r++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), gunmetalMat);
      tooth.position.set(-0.08, 0, r * 0.12);
      shakingJaw.add(tooth);
    }
    crusherGroup.add(shakingJaw);

    const flywheel = new THREE.Group();
    flywheel.position.set(0.1, 1.24, 0.66);
    const wheelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.11, 16), steelMat);
    wheelRim.rotation.x = Math.PI / 2;
    wheelRim.castShadow = true;
    flywheel.add(wheelRim);
    flywheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.13), yellowMat));
    flywheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.13), yellowMat));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10), gunmetalMat);
    hub.rotation.x = Math.PI / 2;
    flywheel.add(hub);
    crusherGroup.add(flywheel);

    root.add(crusherGroup);
    return { group: crusherGroup, shakingJaw, flywheel, x: cx, z: cz };
  };

  const crusherUnits = slotZs.map((sz) => {
    const zone = createDashedZoneGroup(1.85, 1.75);
    zone.position.set(leftCrusherX, 0, sz);
    root.add(zone);

    const emptyPad = createEmptySlotPad(1.72, 1.6, 0xf5b82e);
    emptyPad.position.set(leftCrusherX, 0.005, sz);
    root.add(emptyPad);

    const unit = buildJawCrusherUnit(leftCrusherX, sz);
    return { ...unit, emptyPad };
  });

  // --- 4. CENTER: Brushed Stainless Jones Riffle Splitter (Bo‘lgich) + Dublikat Rack ---
  const splitterGroup = new THREE.Group();
  splitterGroup.position.set(0.0, 0, convZ);

  const splitPostGeo = new THREE.BoxGeometry(0.1, 1.56, 0.1);
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      const post = new THREE.Mesh(splitPostGeo, stainlessDarkMat);
      post.position.set(sx, 0.78, sz);
      post.castShadow = true;
      splitterGroup.add(post);
    }
  }

  const riffleBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.96), stainlessMat);
  riffleBox.position.set(0, 1.38, 0);
  riffleBox.castShadow = true;
  splitterGroup.add(riffleBox);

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

  const sideChute = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.56), stainlessMat);
  sideChute.position.set(0, 1.04, -0.58);
  sideChute.rotation.x = -0.35;
  sideChute.castShadow = true;
  splitterGroup.add(sideChute);

  const splitTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.04), rackBlueMat);
  splitTrim.position.set(0, 1.38, 0.49);
  splitterGroup.add(splitTrim);

  const diverterFlap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), yellowMat);
  diverterFlap.position.set(0, 1.18, 0.49);
  splitterGroup.add(diverterFlap);

  root.add(splitterGroup);

  // Cobalt-and-Oak Dublikat Rack directly behind Center Bo‘lgich
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0.0, 0, -3.45);
  const rackW = 2.6;
  const rackD = 0.86;
  const rackH = 2.38;

  const upGeo = new THREE.BoxGeometry(0.11, rackH, 0.11);
  for (const rx of [-rackW / 2, rackW / 2]) {
    for (const rz of [-rackD / 2, rackD / 2]) {
      const up = new THREE.Mesh(upGeo, rackBlueMat);
      up.position.set(rx, rackH / 2, rz);
      up.castShadow = true;
      rackGroup.add(up);
    }
  }

  const shelfHeights = [0.35, 1.0, 1.65, 2.28];
  const shelfGeo = new THREE.BoxGeometry(rackW + 0.04, 0.08, rackD - 0.02);
  shelfHeights.forEach((sy, idx) => {
    const shelf = new THREE.Mesh(shelfGeo, idx === shelfHeights.length - 1 ? rackBlueMat : oakMat);
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    rackGroup.add(shelf);
  });

  const dupRackSlots: THREE.Group[] = [];
  for (let tier = 0; tier < 3; tier++) {
    const sy = shelfHeights[tier] + 0.05;
    for (let col = 0; col < 5; col++) {
      const sx = -0.96 + col * 0.48;
      for (let row = 0; row < 2; row++) {
        const tray = createCrushedGravelTrayMesh(stainlessMat, chipRockMat, rackBlueMat);
        tray.position.set(sx, sy, row === 0 ? 0.18 : -0.18);
        tray.scale.setScalar(0.84);
        tray.visible = false;
        rackGroup.add(tray);
        dupRackSlots.push(tray);
      }
    }
  }
  root.add(rackGroup);

  // --- 5. RIGHT SIDE: 3 Expandable `pulverizerSlots` (0.074 mm Ring Pulverizers) ---
  const gaugeLedMat = new THREE.MeshStandardMaterial({
    color: 0x5ef2e6,
    emissive: 0x22d3c5,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });

  const buildRingPulverizerUnit = (px: number, pz: number) => {
    const pulverizerGroup = new THREE.Group();
    pulverizerGroup.position.set(px, 0, pz);

    const pulvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.6, 12), gunmetalMat);
    pulvBase.position.y = 0.3;
    pulvBase.castShadow = true;
    pulverizerGroup.add(pulvBase);

    const pulvDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.8, 1.14, 18), tealMat);
    pulvDrum.position.y = 1.17;
    pulvDrum.castShadow = true;
    pulverizerGroup.add(pulvDrum);

    for (const ry of [0.74, 1.6]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.11, 18), stainlessMat);
      ring.position.y = ry;
      ring.castShadow = true;
      pulverizerGroup.add(ring);
    }

    const pulvLid = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.2, 18), steelMat);
    pulvLid.position.y = 1.84;
    pulvLid.castShadow = true;
    pulverizerGroup.add(pulvLid);

    const pulvRotor = new THREE.Group();
    pulvRotor.position.y = 2.01;
    const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 14), stainlessMat);
    pulvRotor.add(rotorHub);
    const rotorBar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.13), yellowMat);
    rotorBar.position.y = 0.05;
    pulvRotor.add(rotorBar);
    pulverizerGroup.add(pulvRotor);

    const gaugePanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.12), steelMat);
    gaugePanel.position.set(0, 1.2, 0.78);
    pulverizerGroup.add(gaugePanel);
    const gaugeLed = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.05), gaugeLedMat);
    gaugeLed.position.set(0, 1.3, 0.84);
    pulverizerGroup.add(gaugeLed);

    const ventStack = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.8, 10), stainlessDarkMat);
    ventStack.position.set(-0.28, 2.28, -0.32);
    pulverizerGroup.add(ventStack);

    root.add(pulverizerGroup);
    return { group: pulverizerGroup, rotor: pulvRotor, x: px, z: pz };
  };

  const pulverizerUnits = slotZs.map((sz) => {
    const zone = createDashedZoneGroup(1.95, 1.8, 0x2dd4bf);
    zone.position.set(rightPulvX, 0, sz);
    root.add(zone);

    const emptyPad = createEmptySlotPad(1.8, 1.65, 0x2dd4bf);
    emptyPad.position.set(rightPulvX, 0.005, sz);
    root.add(emptyPad);

    const unit = buildRingPulverizerUnit(rightPulvX, sz);
    return { ...unit, emptyPad };
  });

  // --- 6. Motorized Omborga Sample Cart ---
  const cart = createOmborgaCart(tealMat, yellowMat, steelMat, wheelMat, pouchPaperMat);
  const palletStop = new THREE.Vector3(4.95, 0, 2.45);
  const dockStop = new THREE.Vector3(0.55, 0, 2.95);
  cart.group.position.copy(palletStop);
  cart.group.rotation.y = Math.PI;
  root.add(cart.group);

  // --- Dynamic Entities: Masked Workers, Trays, Flying Rock Chips & Pale Powder Puffs ---
  const workers: MaskedWorkerActor[] = [];
  const syncWorkers = (targetRaw: number) => {
    const targetCount = Math.max(2, Math.min(6, targetRaw));
    while (workers.length < targetCount) {
      const idx = workers.length;
      const pPos = new THREE.Vector3(-4.85, 0, idx % 2 === 0 ? 0.35 : 1.55);
      const dPos = new THREE.Vector3(-4.52, 0, idx % 2 === 0 ? -0.35 : 0.45);
      const w = createMaskedWorkerActor(workerMats, pPos, dPos, (idx * 0.42) % 1);
      workers.push(w);
      root.add(w.group);
    }
    workers.forEach((w, idx) => {
      w.group.visible = idx < targetCount;
    });
  };
  syncWorkers(2);

  const driedInputs: { mesh: THREE.Group; x: number }[] = [];
  const crushedTrays: {
    mesh: THREE.Group;
    x: number;
    stage: 'toSplitter' | 'toPulverizer' | 'insidePulverizer' | 'exitingPouch';
    timer: number;
  }[] = [];
  const duplicateTrays: { mesh: THREE.Group; z: number }[] = [];
  const waitingPouches: THREE.Group[] = [];
  const particles: Particle[] = [];

  // Seed initial live trays
  {
    const d0 = createDriedCoreSampleMesh(driedCrateMat, rockMat);
    d0.position.set(-4.35, beltY + 0.03, convZ);
    root.add(d0);
    driedInputs.push({ mesh: d0, x: -4.35 });

    const c1 = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
    c1.position.set(-1.35, beltY + 0.03, convZ);
    root.add(c1);
    crushedTrays.push({ mesh: c1, x: -1.35, stage: 'toSplitter', timer: 0 });

    const c2 = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
    c2.position.set(1.55, beltY + 0.03, convZ);
    root.add(c2);
    crushedTrays.push({ mesh: c2, x: 1.55, stage: 'toPulverizer', timer: 0 });
  }

  const addWaitingPouch = () => {
    if (waitingPouches.length >= 6) return;
    const idx = waitingPouches.length;
    const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    pouch.position.set(5.15 + col * 0.5, 0.2 + row * 0.16, 1.15);
    root.add(pouch);
    waitingPouches.push(pouch);
  };
  addWaitingPouch();

  const chipGeo = new THREE.DodecahedronGeometry(0.055, 0);
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.9 });
  const powderGeo = new THREE.IcosahedronGeometry(0.16, 0);
  const powderBaseMat = new THREE.MeshStandardMaterial({
    color: 0xeff2ed,
    transparent: true,
    opacity: 0.65,
    roughness: 1,
  });

  const spawnRockChips = (cx: number, cz: number) => {
    if (particles.length > 26) return;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(chipGeo, chipMat);
      m.position.set(
        cx + (Math.random() - 0.5) * 0.34,
        1.92 + Math.random() * 0.12,
        cz + (Math.random() - 0.5) * 0.3
      );
      root.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.0,
          1.6 + Math.random() * 1.8,
          (Math.random() - 0.5) * 1.9
        ),
        life: 0,
        maxLife: 0.38 + Math.random() * 0.22,
        kind: 'chip',
      });
    }
  };

  const spawnPowderPuff = (px: number, pz: number) => {
    if (particles.length > 26) return;
    const m = new THREE.Mesh(powderGeo, powderBaseMat.clone());
    m.position.set(
      px - 0.28 + (Math.random() - 0.5) * 0.2,
      2.72 + Math.random() * 0.08,
      pz - 0.32 + (Math.random() - 0.5) * 0.2
    );
    m.scale.setScalar(0.5 + Math.random() * 0.28);
    root.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.3,
        0.7 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.22
      ),
      life: 0,
      maxLife: 1.6,
      kind: 'powder',
    });
  };

  let cartState: 'idle' | 'toDock' | 'delivering' | 'toPallet' = 'idle';
  let cartTimer = 0;
  let powderAcc = 0;
  let crushPulse = 0;
  let burstCursor = 0;
  const dirVec = new THREE.Vector3();

  const update = (dt: number, nowMs: number, params: MaydalashUpdateParams) => {
    if (!root.visible) return;

    const activeCrushers = Math.max(1, Math.min(crusherUnits.length, params.crusherSlots || 1));
    const activePulverizers = Math.max(
      1,
      Math.min(pulverizerUnits.length, params.pulverizerSlots || 1)
    );
    const globalMult = params.boostActive ? 2.0 : 1.0;
    const crusherSpeed = (0.9 + (params.crusherLevel - 1) * 0.22) * globalMult;
    const pulvSpeed = (0.92 + (params.pulverizerLevel - 1) * 0.22) * globalMult;
    const beltSpeed = (0.96 + (params.crusherLevel - 1) * 0.14) * globalMult;

    syncWorkers(params.workerCount);

    // Sync Left crusherSlots + Right pulverizerSlots + Center Bo‘lgich with applyUpgradeVisualTier
    crushPulse = Math.max(0, crushPulse - dt * 2.2);
    const jawFreq = (0.018 + params.crusherLevel * 0.002) * globalMult;
    const jawAmp = 0.055 + crushPulse * 0.04;

    for (let i = 0; i < crusherUnits.length; i++) {
      const cu = crusherUnits[i];
      const active = i < activeCrushers;
      cu.group.visible = active;
      cu.emptyPad.visible = !active;
      if (active) {
        cu.shakingJaw.position.x = 0.24 + Math.sin(nowMs * jawFreq + i * 1.4) * jawAmp;
        cu.shakingJaw.rotation.z = 0.16 + Math.cos(nowMs * jawFreq + i * 1.4) * 0.08;
        cu.flywheel.rotation.z -= dt * (5.2 + params.crusherLevel * 1.1) * globalMult;
        applyUpgradeVisualTier(cu.group, params.crusherLevel);
      }
    }

    diverterFlap.rotation.z = Math.sin(nowMs * 0.008 * globalMult) * 0.22;
    applyUpgradeVisualTier(splitterGroup, Math.max(params.crusherLevel, params.pulverizerLevel));

    for (let i = 0; i < pulverizerUnits.length; i++) {
      const pu = pulverizerUnits[i];
      const active = i < activePulverizers;
      pu.group.visible = active;
      pu.emptyPad.visible = !active;
      if (active) {
        pu.rotor.rotation.y += dt * (6.2 + params.pulverizerLevel * 1.3) * globalMult;
        applyUpgradeVisualTier(pu.group, params.pulverizerLevel);
      }
    }

    const visibleQueue = Math.min(queueCrateSlots.length, Math.max(4, params.driedQueue));
    for (let i = 0; i < queueCrateSlots.length; i++) {
      queueCrateSlots[i].visible = i < visibleQueue;
    }

    const visibleDup = Math.min(dupRackSlots.length, Math.max(4, params.duplicateCount));
    for (let i = 0; i < dupRackSlots.length; i++) {
      dupRackSlots[i].visible = i < visibleDup;
    }

    beltTexMain.offset.x -= dt * 0.72 * beltSpeed;
    beltTexSide.offset.x -= dt * 0.55 * crusherSpeed;

    // Masked workers carrying dried core trays to jaw crusher belt
    for (let i = 0; i < workers.length; i++) {
      const w = workers[i];
      if (!w.group.visible) continue;
      const wSpeed = w.speed * globalMult;

      if (w.phase === 'toPallet') {
        w.t += dt * wSpeed * 0.9;
        w.group.position.lerpVectors(w.dropPos, w.palletPos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.palletPos.x - w.dropPos.x, w.palletPos.z - w.dropPos.z);
        const swing = Math.sin(nowMs * 0.011 * globalMult + w.bobOffset) * 0.45;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -swing * 0.7;
        w.rightArm.rotation.x = swing * 0.7;
        w.group.position.y = Math.abs(Math.sin(nowMs * 0.011 * globalMult + w.bobOffset)) * 0.04;
        if (w.t >= 1) {
          w.phase = 'picking';
          w.t = 0;
        }
      } else if (w.phase === 'picking') {
        w.t += dt * wSpeed * 2.0;
        w.leftArm.rotation.x = -1.1;
        w.rightArm.rotation.x = -1.1;
        w.leftLeg.rotation.x = 0;
        w.rightLeg.rotation.x = 0;
        if (w.t >= 1) {
          w.carriedTray.visible = true;
          w.phase = 'toConveyor';
          w.t = 0;
        }
      } else if (w.phase === 'toConveyor') {
        w.t += dt * wSpeed * 0.78;
        w.group.position.lerpVectors(w.palletPos, w.dropPos, Math.min(1, w.t));
        w.group.rotation.y = Math.atan2(w.dropPos.x - w.palletPos.x, w.dropPos.z - w.palletPos.z);
        const swing = Math.sin(nowMs * 0.01 * globalMult + w.bobOffset) * 0.42;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -1.05;
        w.rightArm.rotation.x = -1.05;
        w.group.position.y = Math.abs(Math.sin(nowMs * 0.01 * globalMult + w.bobOffset)) * 0.035;
        if (w.t >= 1) {
          w.phase = 'placing';
          w.t = 0;
        }
      } else {
        w.t += dt * wSpeed * 2.2;
        if (w.t >= 0.45 && w.carriedTray.visible) {
          w.carriedTray.visible = false;
          if (driedInputs.length < 3 + activeCrushers) {
            const sample = createDriedCoreSampleMesh(driedCrateMat, rockMat);
            sample.position.set(-4.55, beltY + 0.03, convZ);
            root.add(sample);
            driedInputs.push({ mesh: sample, x: -4.55 });
          }
        }
        if (w.t >= 1) {
          w.phase = 'toPallet';
          w.t = 0;
        }
      }
    }

    // Dried samples -> Left Jaw Crushers
    for (let i = driedInputs.length - 1; i >= 0; i--) {
      const item = driedInputs[i];
      item.x += dt * beltSpeed * 0.96;
      item.mesh.position.x = item.x;
      if (item.x >= leftCrusherX) {
        root.remove(item.mesh);
        disposeTransientGroup(item.mesh);
        driedInputs.splice(i, 1);

        crushPulse = 1.0;
        const cSlot = crusherUnits[burstCursor % activeCrushers];
        burstCursor++;
        spawnRockChips(cSlot.x, cSlot.z);

        const crushed = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
        crushed.position.set(-2.75, beltY + 0.03, convZ);
        root.add(crushed);
        crushedTrays.push({ mesh: crushed, x: -2.75, stage: 'toSplitter', timer: 0 });
      }
    }

    // Crushed gravel -> Center Bo‘lgich -> Right Ring Pulverizers -> Sealed 0.074 mm pouch
    for (let i = crushedTrays.length - 1; i >= 0; i--) {
      const ct = crushedTrays[i];
      if (ct.stage === 'toSplitter') {
        ct.x += dt * beltSpeed * 0.98;
        ct.mesh.position.x = ct.x;
        if (ct.x >= -0.1) {
          ct.stage = 'toPulverizer';
          ct.x = 0.55;
          ct.mesh.position.x = ct.x;

          const dupTray = createCrushedGravelTrayMesh(stainlessMat, chipRockMat, rackBlueMat);
          dupTray.position.set(0.0, beltY + 0.03, convZ - 0.45);
          root.add(dupTray);
          duplicateTrays.push({ mesh: dupTray, z: convZ - 0.45 });
        }
      } else if (ct.stage === 'toPulverizer') {
        ct.x += dt * beltSpeed * 0.98;
        ct.mesh.position.x = ct.x;
        if (ct.x >= 2.7) {
          ct.stage = 'insidePulverizer';
          ct.mesh.visible = false;
          ct.timer = 0;
        }
      } else if (ct.stage === 'insidePulverizer') {
        ct.timer += dt * pulvSpeed;
        if (ct.timer >= 1.15) {
          root.remove(ct.mesh);
          disposeTransientGroup(ct.mesh);
          const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
          ct.mesh = pouch;
          ct.x = 4.45;
          pouch.position.set(ct.x, beltY + 0.03, convZ);
          root.add(pouch);
          ct.stage = 'exitingPouch';
          const pSlot = pulverizerUnits[burstCursor % activePulverizers];
          spawnPowderPuff(pSlot.x, pSlot.z);
        }
      } else {
        ct.x += dt * beltSpeed * 1.0;
        ct.mesh.position.x = ct.x;
        if (ct.x >= 5.38) {
          root.remove(ct.mesh);
          disposeTransientGroup(ct.mesh);
          crushedTrays.splice(i, 1);
          addWaitingPouch();
        }
      }
    }

    for (let i = duplicateTrays.length - 1; i >= 0; i--) {
      const dtItem = duplicateTrays[i];
      dtItem.z -= dt * crusherSpeed * 0.96;
      dtItem.mesh.position.z = dtItem.z;
      if (dtItem.z <= -2.95) {
        root.remove(dtItem.mesh);
        disposeTransientGroup(dtItem.mesh);
        duplicateTrays.splice(i, 1);
      }
    }

    powderAcc += dt * (params.boostActive ? 2.1 : 1.0);
    if (powderAcc >= 0.62) {
      powderAcc = 0;
      const pSlot = pulverizerUnits[Math.floor((nowMs / 700) % activePulverizers)];
      spawnPowderPuff(pSlot.x, pSlot.z);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      const frac = p.life / p.maxLife;
      if (frac >= 1) {
        root.remove(p.mesh);
        if (p.kind === 'powder') (p.mesh.material as THREE.Material).dispose();
        particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.kind === 'powder') {
        p.mesh.scale.setScalar(0.5 + frac * 1.15);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.6;
      } else {
        p.vel.y -= 7.4 * dt;
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.y += dt * 5;
        p.mesh.scale.setScalar(1 - frac * 0.55);
      }
    }

    // Omborga Motorized Cart loop
    const cartSpeed = (2.15 + (params.pulverizerLevel - 1) * 0.25) * globalMult;
    if (cartState === 'idle') {
      cart.group.position.lerp(palletStop, dt * 3);
      if (waitingPouches.length > 0) {
        const pouch = waitingPouches.pop()!;
        root.remove(pouch);
        disposeTransientGroup(pouch);
        cart.carriedPouchStack.visible = true;
        cartState = 'toDock';
        cartTimer = 0;
      }
    } else if (cartState === 'toDock') {
      dirVec.copy(dockStop).sub(cart.group.position);
      const dist = dirVec.length();
      if (dist < 0.08) {
        cartState = 'delivering';
        cartTimer = 0;
      } else {
        dirVec.normalize();
        cart.group.position.addScaledVector(dirVec, Math.min(dist, cartSpeed * dt));
        cart.group.rotation.y = Math.atan2(dirVec.x, dirVec.z);
        cart.wheels.forEach((w) => (w.rotation.x += dt * cartSpeed * 5));
      }
    } else if (cartState === 'delivering') {
      cartTimer += dt * globalMult;
      if (cartTimer >= 0.35 && cart.carriedPouchStack.visible) {
        cart.carriedPouchStack.visible = false;
      }
      if (cartTimer >= 0.72) cartState = 'toPallet';
    } else {
      dirVec.copy(palletStop).sub(cart.group.position);
      const dist = dirVec.length();
      if (dist < 0.08) {
        cartState = 'idle';
      } else {
        dirVec.normalize();
        cart.group.position.addScaledVector(dirVec, Math.min(dist, cartSpeed * dt));
        cart.group.rotation.y = Math.atan2(dirVec.x, dirVec.z);
        cart.wheels.forEach((w) => (w.rotation.x += dt * cartSpeed * 5));
      }
    }
  };

  return { group: root, update };
}
