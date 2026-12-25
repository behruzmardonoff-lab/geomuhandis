import * as THREE from 'three';
import {
  createBeltTexture,
  createCrushedGravelTrayMesh,
  createDashedZoneGroup,
  createHazardStripeTexture,
  createPallet,
  createSealedPouchMesh,
  disposeTransientGroup,
} from './shared';

export interface MaydalashUpdateParams {
  crusherLevel: number;
  pulverizerLevel: number;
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
    new THREE.CylinderGeometry(0.11, 0.11, 9.2, 10),
    stainlessDarkMat
  );
  dustDuct.rotation.z = Math.PI / 2;
  dustDuct.position.set(0.0, 2.75, -3.95);
  root.add(dustDuct);

  const cycloneBody = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.05, 12), tealDarkMat);
  cycloneBody.position.set(-4.35, 1.78, -3.72);
  cycloneBody.castShadow = true;
  root.add(cycloneBody);
  const cycloneCone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.78, 12), tealMat);
  cycloneCone.rotation.x = Math.PI;
  cycloneCone.position.set(-4.35, 0.88, -3.72);
  cycloneCone.castShadow = true;
  root.add(cycloneCone);
  const cyclonePipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.75, 10),
    stainlessDarkMat
  );
  cyclonePipe.position.set(-4.35, 2.55, -3.82);
  root.add(cyclonePipe);

  // Connecting duct riser from Ring Pulverizer to overhead dust duct
  const pulvDuctRiser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 1.65, 10),
    stainlessDarkMat
  );
  pulvDuctRiser.rotation.x = -0.78;
  pulvDuctRiser.position.set(2.75, 2.45, -2.15);
  root.add(pulvDuctRiser);

  // --- Safety-Yellow Dashed Floor Zones ---
  const inputZone = createDashedZoneGroup(2.4, 2.95);
  inputZone.position.set(-4.05, 0, 1.25);
  root.add(inputZone);

  const crusherZone = createDashedZoneGroup(2.05, 2.0);
  crusherZone.position.set(-1.6, 0, -0.35);
  root.add(crusherZone);

  const splitterZone = createDashedZoneGroup(1.8, 1.8);
  splitterZone.position.set(0.75, 0, -0.35);
  root.add(splitterZone);

  const pulverizerZone = createDashedZoneGroup(2.3, 2.2);
  pulverizerZone.position.set(3.0, 0, -0.35);
  root.add(pulverizerZone);

  const dockZone = createDashedZoneGroup(2.75, 1.75);
  dockZone.position.set(0.2, 0, 3.1);
  root.add(dockZone);

  const dockStrip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.025, 0.22), hazardMat);
  dockStrip.position.set(0.2, 0.015, 3.88);
  root.add(dockStrip);

  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10);
  for (const bx of [-1.05, 1.45]) {
    const b = new THREE.Mesh(bollardGeo, yellowMat);
    b.position.set(bx, 0.31, 3.72);
    b.castShadow = true;
    root.add(b);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.12, 10), gunmetalMat);
    bCap.position.set(bx, 0.52, 3.72);
    root.add(bCap);
  }

  const dockBin = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.56), rackBlueMat);
  dockBin.position.set(-0.6, 0.21, 3.35);
  dockBin.castShadow = true;
  root.add(dockBin);
  const dockBinLid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.6), tealMat);
  dockBinLid.position.set(-0.6, 0.44, 3.35);
  root.add(dockBinLid);

  // --- 1. Input Pallets Stacked with Dried Core Trays ---
  const palletA = createPallet(oakMat, darkOakMat);
  palletA.position.set(-4.05, 0, 0.58);
  root.add(palletA);

  const palletB = createPallet(oakMat, darkOakMat);
  palletB.position.set(-4.05, 0, 1.92);
  root.add(palletB);

  const queueCrateSlots: THREE.Group[] = [];
  for (let layer = 0; layer < 2; layer++) {
    for (const cz of [0.58, 1.92]) {
      for (const ox of [-0.3, 0.3]) {
        for (const oz of [-0.22, 0.22]) {
          const crate = createDriedCoreSampleMesh(driedCrateMat, rockMat);
          crate.position.set(-4.05 + ox, 0.18 + layer * 0.21, cz + oz);
          crate.scale.setScalar(1.04);
          crate.visible = false;
          root.add(crate);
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

  addConveyorSegment(-2.85, 2.2, convZ, 0.74, conveyorGreenMat);
  addConveyorSegment(3.75, 4.55, convZ, 0.72, conveyorGreenMat);

  // Side conveyor from Riffle Splitter back to Dublikat Rack
  const sideLen = 2.45;
  const sideX = 0.75;
  const sideZCenter = -1.92;
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, sideLen), steelMat);
  sideFrame.position.set(sideX, beltY - 0.08, sideZCenter);
  sideFrame.castShadow = true;
  root.add(sideFrame);

  const sideBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, sideLen), conveyorSideGreenMat);
  sideBeltMesh.position.set(sideX, beltY, sideZCenter);
  root.add(sideBeltMesh);

  for (const lz of [-1.15, -2.95]) {
    for (const lx of [sideX - 0.27, sideX + 0.27]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, beltY - 0.1, 0.09), gunmetalMat);
      leg.position.set(lx, (beltY - 0.1) / 2, lz);
      root.add(leg);
    }
  }

  const exitPallet = createPallet(oakMat, darkOakMat);
  exitPallet.position.set(4.45, 0, 1.0);
  root.add(exitPallet);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.9), stainlessDarkMat);
  chute.position.set(4.45, 0.58, 0.32);
  chute.rotation.x = 0.42;
  chute.castShadow = true;
  root.add(chute);

  // --- 3. Stage 5: Dark-Steel & Yellow 2–3 mm Jaw Crusher + Spinning Flywheel ---
  const crusherGroup = new THREE.Group();
  crusherGroup.position.set(-1.6, 0, convZ);

  const crusherLegGeo = new THREE.BoxGeometry(1.38, 0.85, 0.26);
  for (const cz of [-0.58, 0.58]) {
    const sideBase = new THREE.Mesh(crusherLegGeo, gunmetalMat);
    sideBase.position.set(0, 0.425, cz);
    sideBase.castShadow = true;
    crusherGroup.add(sideBase);
  }

  const chamber = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.88, 1.24), gunmetalMat);
  chamber.position.set(0, 1.24, 0);
  chamber.castShadow = true;
  crusherGroup.add(chamber);

  const crusherBand = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.05), hazardMat);
  crusherBand.position.set(0, 0.92, 0.63);
  crusherGroup.add(crusherBand);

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
    crusherGroup.add(m);
  }

  const fixedJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.72), steelMat);
  fixedJaw.position.set(-0.34, 1.72, 0);
  fixedJaw.rotation.z = -0.18;
  crusherGroup.add(fixedJaw);

  const shakingJaw = new THREE.Group();
  shakingJaw.position.set(0.28, 1.72, 0);
  const jawSlab = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.72), stainlessMat);
  jawSlab.castShadow = true;
  shakingJaw.add(jawSlab);
  for (let r = -2; r <= 2; r++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), gunmetalMat);
    tooth.position.set(-0.09, 0, r * 0.13);
    shakingJaw.add(tooth);
  }
  crusherGroup.add(shakingJaw);

  const flywheel = new THREE.Group();
  flywheel.position.set(0.12, 1.28, 0.72);
  const wheelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16), steelMat);
  wheelRim.rotation.x = Math.PI / 2;
  wheelRim.castShadow = true;
  flywheel.add(wheelRim);
  flywheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.14), yellowMat));
  flywheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 0.14), yellowMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 10), gunmetalMat);
  hub.rotation.x = Math.PI / 2;
  flywheel.add(hub);
  crusherGroup.add(flywheel);

  root.add(crusherGroup);

  // --- 4. Stage 6: Brushed Stainless Jones Riffle Splitter (Bo‘lgich) + Dublikat Rack ---
  const splitterGroup = new THREE.Group();
  splitterGroup.position.set(0.75, 0, convZ);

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

  // Cobalt-and-Oak Dublikat Rack filled with duplicate gravel trays
  const rackGroup = new THREE.Group();
  rackGroup.position.set(0.75, 0, -3.72);
  const rackW = 2.6;
  const rackD = 0.9;
  const rackH = 2.45;

  const upGeo = new THREE.BoxGeometry(0.11, rackH, 0.11);
  for (const rx of [-rackW / 2, rackW / 2]) {
    for (const rz of [-rackD / 2, rackD / 2]) {
      const up = new THREE.Mesh(upGeo, rackBlueMat);
      up.position.set(rx, rackH / 2, rz);
      up.castShadow = true;
      rackGroup.add(up);
    }
  }

  const shelfHeights = [0.35, 1.02, 1.69, 2.34];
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
        tray.scale.setScalar(0.86);
        tray.visible = false;
        rackGroup.add(tray);
        dupRackSlots.push(tray);
      }
    }
  }
  root.add(rackGroup);

  // --- 5. Stage 7: Round Teal & Brushed-Steel 0.074 mm Ring Pulverizer ---
  const pulverizerGroup = new THREE.Group();
  pulverizerGroup.position.set(3.0, 0, convZ);

  const pulvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.62, 12), gunmetalMat);
  pulvBase.position.y = 0.31;
  pulvBase.castShadow = true;
  pulverizerGroup.add(pulvBase);

  const pulvDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 1.18, 20), tealMat);
  pulvDrum.position.y = 1.21;
  pulvDrum.castShadow = true;
  pulverizerGroup.add(pulvDrum);

  for (const ry of [0.76, 1.66]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 20), stainlessMat);
    ring.position.y = ry;
    ring.castShadow = true;
    pulverizerGroup.add(ring);
  }

  const pulvLid = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.22, 20), steelMat);
  pulvLid.position.y = 1.9;
  pulvLid.castShadow = true;
  pulverizerGroup.add(pulvLid);

  const pulvRotor = new THREE.Group();
  pulvRotor.position.y = 2.08;
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 14), stainlessMat);
  pulvRotor.add(rotorHub);
  const rotorBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.14), yellowMat);
  rotorBar.position.y = 0.06;
  pulvRotor.add(rotorBar);
  pulverizerGroup.add(pulvRotor);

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

  const ventStack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.85, 10), stainlessDarkMat);
  ventStack.position.set(-0.32, 2.35, -0.35);
  pulverizerGroup.add(ventStack);

  root.add(pulverizerGroup);

  // --- 6. Motorized Omborga Sample Cart ---
  const cart = createOmborgaCart(tealMat, yellowMat, steelMat, wheelMat, pouchPaperMat);
  const palletStop = new THREE.Vector3(3.9, 0, 2.22);
  const dockStop = new THREE.Vector3(0.75, 0, 2.95);
  cart.group.position.copy(palletStop);
  cart.group.rotation.y = Math.PI;
  root.add(cart.group);

  // --- Dynamic Entities: Masked Workers, Trays, Flying Rock Chips & Pale Powder Puffs ---
  const workers: MaskedWorkerActor[] = [];
  const syncWorkers = (targetRaw: number) => {
    const targetCount = Math.max(2, Math.min(6, targetRaw));
    while (workers.length < targetCount) {
      const idx = workers.length;
      const pPos = new THREE.Vector3(-3.3, 0, idx % 2 === 0 ? 0.7 : 1.85);
      const dPos = new THREE.Vector3(-2.68, 0, idx % 2 === 0 ? 0.25 : 0.34);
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
    d0.position.set(-2.45, beltY + 0.03, convZ);
    root.add(d0);
    driedInputs.push({ mesh: d0, x: -2.45 });

    const c1 = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
    c1.position.set(-0.35, beltY + 0.03, convZ);
    root.add(c1);
    crushedTrays.push({ mesh: c1, x: -0.35, stage: 'toSplitter', timer: 0 });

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
    pouch.position.set(4.18 + col * 0.52, 0.2 + row * 0.16, 1.0);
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

  const spawnRockChips = () => {
    if (particles.length > 26) return;
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(chipGeo, chipMat);
      m.position.set(
        -1.6 + (Math.random() - 0.5) * 0.34,
        1.98 + Math.random() * 0.12,
        convZ + (Math.random() - 0.5) * 0.3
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

  const spawnPowderPuff = () => {
    if (particles.length > 26) return;
    const m = new THREE.Mesh(powderGeo, powderBaseMat.clone());
    m.position.set(
      2.68 + (Math.random() - 0.5) * 0.2,
      2.8 + Math.random() * 0.08,
      convZ - 0.35 + (Math.random() - 0.5) * 0.2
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
  const dirVec = new THREE.Vector3();

  const update = (dt: number, nowMs: number, params: MaydalashUpdateParams) => {
    if (!root.visible) return;
    const globalMult = params.boostActive ? 2.0 : 1.0;
    const crusherSpeed = (0.9 + (params.crusherLevel - 1) * 0.22) * globalMult;
    const pulvSpeed = (0.92 + (params.pulverizerLevel - 1) * 0.22) * globalMult;
    const beltSpeed = (0.96 + (params.crusherLevel - 1) * 0.14) * globalMult;

    syncWorkers(params.workerCount);

    const visibleQueue = Math.min(queueCrateSlots.length, Math.max(4, params.driedQueue));
    for (let i = 0; i < queueCrateSlots.length; i++) {
      queueCrateSlots[i].visible = i < visibleQueue;
    }

    const visibleDup = Math.min(dupRackSlots.length, Math.max(4, params.duplicateCount));
    for (let i = 0; i < dupRackSlots.length; i++) {
      dupRackSlots[i].visible = i < visibleDup;
    }

    crushPulse = Math.max(0, crushPulse - dt * 2.2);
    const jawFreq = (0.018 + params.crusherLevel * 0.002) * globalMult;
    const jawAmp = 0.055 + crushPulse * 0.04;
    shakingJaw.position.x = 0.24 + Math.sin(nowMs * jawFreq) * jawAmp;
    shakingJaw.rotation.z = 0.16 + Math.cos(nowMs * jawFreq) * 0.08;
    flywheel.rotation.z -= dt * (5.2 + params.crusherLevel * 1.1) * globalMult;
    diverterFlap.rotation.z = Math.sin(nowMs * 0.008 * globalMult) * 0.22;
    pulvRotor.rotation.y += dt * (6.2 + params.pulverizerLevel * 1.3) * globalMult;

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
          if (driedInputs.length < 4) {
            const sample = createDriedCoreSampleMesh(driedCrateMat, rockMat);
            sample.position.set(-2.68, beltY + 0.03, convZ);
            root.add(sample);
            driedInputs.push({ mesh: sample, x: -2.68 });
          }
        }
        if (w.t >= 1) {
          w.phase = 'toPallet';
          w.t = 0;
        }
      }
    }

    // Dried samples -> Jaw Crusher
    for (let i = driedInputs.length - 1; i >= 0; i--) {
      const item = driedInputs[i];
      item.x += dt * beltSpeed * 0.94;
      item.mesh.position.x = item.x;
      if (item.x >= -1.68) {
        root.remove(item.mesh);
        disposeTransientGroup(item.mesh);
        driedInputs.splice(i, 1);

        crushPulse = 1.0;
        spawnRockChips();

        const crushed = createCrushedGravelTrayMesh(stainlessMat, chipRockMat);
        crushed.position.set(-0.98, beltY + 0.03, convZ);
        root.add(crushed);
        crushedTrays.push({ mesh: crushed, x: -0.98, stage: 'toSplitter', timer: 0 });
      }
    }

    // Crushed gravel -> Riffle Splitter -> Ring Pulverizer -> Sealed 0.074 mm pouch
    for (let i = crushedTrays.length - 1; i >= 0; i--) {
      const ct = crushedTrays[i];
      if (ct.stage === 'toSplitter') {
        ct.x += dt * beltSpeed * 0.94;
        ct.mesh.position.x = ct.x;
        if (ct.x >= 0.65) {
          ct.stage = 'toPulverizer';
          ct.x = 1.12;
          ct.mesh.position.x = ct.x;

          const dupTray = createCrushedGravelTrayMesh(stainlessMat, chipRockMat, rackBlueMat);
          dupTray.position.set(0.75, beltY + 0.03, convZ - 0.42);
          root.add(dupTray);
          duplicateTrays.push({ mesh: dupTray, z: convZ - 0.42 });
        }
      } else if (ct.stage === 'toPulverizer') {
        ct.x += dt * beltSpeed * 0.94;
        ct.mesh.position.x = ct.x;
        if (ct.x >= 2.25) {
          ct.stage = 'insidePulverizer';
          ct.mesh.visible = false;
          ct.timer = 0;
        }
      } else if (ct.stage === 'insidePulverizer') {
        ct.timer += dt * pulvSpeed;
        if (ct.timer >= 1.2) {
          root.remove(ct.mesh);
          disposeTransientGroup(ct.mesh);
          const pouch = createSealedPouchMesh(pouchPaperMat, tealMat, yellowMat);
          ct.mesh = pouch;
          ct.x = 3.8;
          pouch.position.set(ct.x, beltY + 0.03, convZ);
          root.add(pouch);
          ct.stage = 'exitingPouch';
          spawnPowderPuff();
        }
      } else {
        ct.x += dt * beltSpeed * 0.98;
        ct.mesh.position.x = ct.x;
        if (ct.x >= 4.52) {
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
      if (dtItem.z <= -3.15) {
        root.remove(dtItem.mesh);
        disposeTransientGroup(dtItem.mesh);
        duplicateTrays.splice(i, 1);
      }
    }

    powderAcc += dt * (params.boostActive ? 2.1 : 1.0);
    if (powderAcc >= 0.62) {
      powderAcc = 0;
      spawnPowderPuff();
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
