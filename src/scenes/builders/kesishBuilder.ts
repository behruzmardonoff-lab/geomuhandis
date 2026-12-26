import * as THREE from 'three';
import {
  applyUpgradeVisualTier,
  createBeltTexture,
  createDashedZoneGroup,
  createEmptySlotPad,
  createHalfCoreMesh,
  createHazardStripeTexture,
  createPallet,
  createRockStrataTexture,
  createWholeCoreMesh,
  disposeTransientGroup,
} from './shared';

export interface KesishUpdateParams {
  sawLevel: number;
  sawSlots: number;
  ovenLevel: number;
  workerCount: number;
  halfCoresStored: number;
  boostActive: boolean;
}

export interface KesishRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: KesishUpdateParams) => void;
}

interface WorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  carriedCore: THREE.Mesh;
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
  kind: 'spark' | 'water' | 'steam';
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

function createKesishWorker(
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
) {
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 1.04), yellowMat);
  body.position.set(0, 0.36, -0.1);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 0.28), darkMat);
  rear.position.set(0, 0.32, -0.6);
  rear.castShadow = true;
  g.add(rear);

  const pillarGeo = new THREE.BoxGeometry(0.055, 0.78, 0.055);
  for (const [cx, cz] of [
    [-0.31, -0.42],
    [0.31, -0.42],
    [-0.31, 0.28],
    [0.31, 0.28],
  ] as [number, number][]) {
    const p = new THREE.Mesh(pillarGeo, darkMat);
    p.position.set(cx, 0.94, cz);
    p.castShadow = true;
    g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.8), darkMat);
  roof.position.set(0, 1.33, -0.07);
  roof.castShadow = true;
  g.add(roof);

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

  const mastGeo = new THREE.BoxGeometry(0.08, 1.15, 0.09);
  for (const mx of [-0.24, 0.24]) {
    const m = new THREE.Mesh(mastGeo, darkMat);
    m.position.set(mx, 0.68, 0.46);
    m.castShadow = true;
    g.add(m);
  }

  const forks = new THREE.Group();
  forks.position.set(0, 0.19, 0.48);
  const forkGeo = new THREE.BoxGeometry(0.1, 0.045, 0.66);
  for (const fx of [-0.2, 0.2]) {
    const f = new THREE.Mesh(forkGeo, darkMat);
    f.position.set(fx, 0, 0.3);
    f.castShadow = true;
    forks.add(f);
  }
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.05), darkMat);
  carriage.position.set(0, 0.1, 0.02);
  forks.add(carriage);

  const carriedCrate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.56), driedCrateMat);
  carriedCrate.position.set(0, 0.21, 0.34);
  carriedCrate.castShadow = true;
  carriedCrate.visible = false;
  forks.add(carriedCrate);
  g.add(forks);

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-0.4, 0.175, 0.26],
    [0.4, 0.175, 0.26],
    [-0.4, 0.175, -0.44],
    [0.4, 0.175, -0.44],
  ] as [number, number, number][]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
    wheels.push(w);
  }

  return { group: g, carriedCrate, forks, wheels };
}

export function buildKesishInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.49
): KesishRoomInstance {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const beltTexMain = createBeltTexture(disposableTextures, 4);
  const beltTexSide = createBeltTexture(disposableTextures, 2.2);
  beltTexSide.rotation = Math.PI / 2;
  beltTexSide.center.set(0.5, 0.5);
  const hazardTex = createHazardStripeTexture(disposableTextures, 3);
  const rockTex = createRockStrataTexture(disposableTextures);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.56, metalness: 0.24 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x485361, roughness: 0.54, metalness: 0.28 });
  const sawYellowMat = new THREE.MeshStandardMaterial({ color: 0xf7b724, roughness: 0.38, metalness: 0.12 });
  const bladeMetalMat = new THREE.MeshStandardMaterial({ color: 0xe3e9f0, roughness: 0.28, metalness: 0.48 });
  const conveyorGreenMat = new THREE.MeshStandardMaterial({ map: beltTexMain, roughness: 0.72, metalness: 0.06 });
  const conveyorSideGreenMat = new THREE.MeshStandardMaterial({ map: beltTexSide, roughness: 0.72, metalness: 0.06 });
  const ovenOrangeMat = new THREE.MeshStandardMaterial({ color: 0xe86a24, roughness: 0.52, metalness: 0.14 });
  const ovenGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffae34,
    emissive: 0xff8c1a,
    emissiveIntensity: 1.55,
    roughness: 0.35,
  });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0xb98552, roughness: 0.78, metalness: 0.02 });
  const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x855c34, roughness: 0.85, metalness: 0.02 });
  const rackBlueMat = new THREE.MeshStandardMaterial({ color: 0x3170bc, roughness: 0.5, metalness: 0.16 });
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.92, metalness: 0.04 });
  const rockEndMat = new THREE.MeshStandardMaterial({ color: 0x858b91, roughness: 0.9 });
  const cutFaceMat = new THREE.MeshStandardMaterial({ color: 0xd0c9b9, roughness: 0.6, metalness: 0.05 });
  const driedCrateMat = new THREE.MeshStandardMaterial({ color: 0xcf9050, roughness: 0.72, metalness: 0.04 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9ad3f5,
    transparent: true,
    opacity: 0.24,
    roughness: 0.1,
    metalness: 0.08,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x353c45, roughness: 0.88 });

  const workerMats = {
    helmet: new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.34, metalness: 0.08 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.7 }),
    overalls: new THREE.MeshStandardMaterial({ color: 0x327cd0, roughness: 0.74 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.8 }),
    boots: new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.85 }),
    rock: rockMat,
  };

  // --- Safety-Yellow Dashed Floor Outlines ---
  const rawZone = createDashedZoneGroup(2.15, 3.0);
  rawZone.position.set(-5.0, 0, 0.35);
  root.add(rawZone);

  const ovenZone = createDashedZoneGroup(2.45, 2.25);
  ovenZone.position.set(3.75, 0, -0.15);
  root.add(ovenZone);

  const dockZone = createDashedZoneGroup(2.55, 1.5);
  dockZone.position.set(1.6, 0, 3.15);
  root.add(dockZone);

  const dockStrip = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.025, 0.2), hazardMat);
  dockStrip.position.set(1.6, 0.015, 3.82);
  dockStrip.receiveShadow = true;
  root.add(dockStrip);

  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10);
  for (const bx of [0.42, 2.78]) {
    const b = new THREE.Mesh(bollardGeo, sawYellowMat);
    b.position.set(bx, 0.31, 3.68);
    b.castShadow = true;
    root.add(b);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.12, 10), gunmetalMat);
    bCap.position.set(bx, 0.52, 3.68);
    root.add(bCap);
  }

  const dockCrateRef1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.56), driedCrateMat);
  dockCrateRef1.position.set(0.92, 0.19, 3.3);
  dockCrateRef1.castShadow = true;
  root.add(dockCrateRef1);

  // --- 1. Oak Core Pallets Stacked with Banded Granite Cores ---
  const palletA = createPallet(oakMat, darkOakMat);
  palletA.position.set(-5.0, 0, -0.35);
  root.add(palletA);

  const palletB = createPallet(oakMat, darkOakMat);
  palletB.position.set(-5.0, 0, 1.05);
  root.add(palletB);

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
        core.scale.set(1.18, 0.88, 0.88);
        root.add(core);
      }
    });
  };
  fillPalletWithCores(new THREE.Vector3(-5.0, 0, -0.35));
  fillPalletWithCores(new THREE.Vector3(-5.0, 0, 1.05));

  // --- 2. Dual Parallel Emerald-Green Saw Conveyors Merging into 1 Shared 105°C Oven ---
  const beltY = 0.78;
  const laneNorthZ = -1.0;
  const laneSouthZ = 1.3;
  const ovenZ = -0.15;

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
    root.add(frame);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, widthZ), mat);
    belt.position.set(cx, beltY, zCenter);
    belt.receiveShadow = true;
    root.add(belt);

    const legGeo = new THREE.BoxGeometry(0.1, beltY - 0.1, 0.1);
    const legPositionsX = len > 2.2 ? [xStart + 0.2, cx, xEnd - 0.2] : [xStart + 0.2, xEnd - 0.2];
    for (const lx of legPositionsX) {
      for (const lz of [zCenter - widthZ / 2, zCenter + widthZ / 2]) {
        const leg = new THREE.Mesh(legGeo, gunmetalMat);
        leg.position.set(lx, (beltY - 0.1) / 2, lz);
        leg.castShadow = true;
        root.add(leg);
      }
    }
  };

  // North saw lane & South saw lane -> shared oven feeder
  addConveyorSegment(-3.55, 2.35, laneNorthZ, 0.72, conveyorGreenMat);
  addConveyorSegment(-3.55, 2.35, laneSouthZ, 0.72, conveyorGreenMat);
  addConveyorSegment(2.35, 3.05, ovenZ, 0.84, conveyorGreenMat);
  addConveyorSegment(4.55, 5.55, ovenZ, 0.74, conveyorGreenMat);

  // Cross-merge collector belt linking both saw lanes directly into the 1 shared 105°C oven
  const mergeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 2.95), steelMat);
  mergeFrame.position.set(2.3, beltY - 0.08, 0.15);
  mergeFrame.castShadow = true;
  root.add(mergeFrame);
  const mergeBelt = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 2.85), conveyorSideGreenMat);
  mergeBelt.position.set(2.3, beltY, 0.15);
  mergeBelt.receiveShadow = true;
  root.add(mergeBelt);

  // Side conveyor from North saw lane back to 1/2 Archive Rack
  const sideLen = 2.05;
  const sideX = -0.75;
  const sideZCenter = -2.25;
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, sideLen), steelMat);
  sideFrame.position.set(sideX, beltY - 0.08, sideZCenter);
  sideFrame.castShadow = true;
  root.add(sideFrame);

  const sideBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, sideLen), conveyorSideGreenMat);
  sideBeltMesh.position.set(sideX, beltY, sideZCenter);
  sideBeltMesh.receiveShadow = true;
  root.add(sideBeltMesh);

  const exitPallet = createPallet(oakMat, darkOakMat);
  exitPallet.position.set(5.35, 0, 1.3);
  root.add(exitPallet);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.92), gunmetalMat);
  chute.position.set(5.35, 0.56, 0.58);
  chute.rotation.x = 0.42;
  chute.castShadow = true;
  root.add(chute);

  // --- 3. 4 Expandable Diamond Saw Slots (Buy Extra Saws!) ---
  const sharedBladeGeo = createSawBladeGeometry(0.6, 22);
  const buildDiamondSawUnit = (sx: number, sz: number) => {
    const sawGroup = new THREE.Group();
    sawGroup.position.set(sx, 0, sz);

    const sawLegGeo = new THREE.BoxGeometry(0.13, 1.84, 0.13);
    for (const lz of [-0.54, 0.54]) {
      const post = new THREE.Mesh(sawLegGeo, steelMat);
      post.position.set(0, 0.92, lz);
      post.castShadow = true;
      sawGroup.add(post);
    }

    const sawCrossbar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 1.24), steelMat);
    sawCrossbar.position.set(0, 1.86, 0);
    sawCrossbar.castShadow = true;
    sawGroup.add(sawCrossbar);

    const sawHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.32, 16, 1, false, -0.15, Math.PI + 0.3),
      sawYellowMat
    );
    sawHood.rotation.z = Math.PI / 2;
    sawHood.rotation.y = Math.PI / 2;
    sawHood.position.set(0, 1.24, -0.11);
    sawHood.castShadow = true;
    sawGroup.add(sawHood);

    const sawStripe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, 1.14), hazardMat);
    sawStripe.position.set(0, 1.95, 0);
    sawGroup.add(sawStripe);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.34, 12), gunmetalMat);
    motor.rotation.x = Math.PI / 2;
    motor.position.set(0, 1.42, -0.72);
    motor.castShadow = true;
    sawGroup.add(motor);

    const splashGuard = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.03), glassMat);
    splashGuard.position.set(0, 1.16, 0.5);
    sawGroup.add(splashGuard);

    const sawBlade = new THREE.Mesh(sharedBladeGeo, bladeMetalMat);
    sawBlade.position.set(0, 1.2, 0.02);
    sawBlade.castShadow = true;
    sawGroup.add(sawBlade);

    const sawHub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12), sawYellowMat);
    sawHub.rotation.x = Math.PI / 2;
    sawHub.position.set(0, 1.2, 0.02);
    sawGroup.add(sawHub);

    root.add(sawGroup);
    return { group: sawGroup, blade: sawBlade, x: sx, z: sz };
  };

  const sawSlotCoords: [number, number][] = [
    [-2.05, laneNorthZ],
    [-2.05, laneSouthZ],
    [0.45, laneNorthZ],
    [0.45, laneSouthZ],
  ];

  const sawUnits = sawSlotCoords.map(([sx, sz]) => {
    const zone = createDashedZoneGroup(1.9, 1.55);
    zone.position.set(sx, 0, sz);
    root.add(zone);

    const emptyPad = createEmptySlotPad(1.78, 1.42, 0xf5b82e);
    emptyPad.position.set(sx, 0.005, sz);
    root.add(emptyPad);

    const unit = buildDiamondSawUnit(sx, sz);
    return { ...unit, emptyPad };
  });

  // --- 4. Oak-and-Blue 1/2 Storage Rack (Fills Dynamically!) ---
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-0.75, 0, -3.55);
  const rackW = 2.8;
  const rackD = 0.86;
  const rackH = 2.35;

  const upGeo = new THREE.BoxGeometry(0.11, rackH, 0.11);
  for (const rx of [-rackW / 2, rackW / 2]) {
    for (const rz of [-rackD / 2, rackD / 2]) {
      const up = new THREE.Mesh(upGeo, rackBlueMat);
      up.position.set(rx, rackH / 2, rz);
      up.castShadow = true;
      rackGroup.add(up);
    }
  }

  const shelfHeights = [0.35, 1.0, 1.65, 2.26];
  const shelfGeo = new THREE.BoxGeometry(rackW + 0.04, 0.08, rackD - 0.02);
  shelfHeights.forEach((sy, idx) => {
    const shelf = new THREE.Mesh(shelfGeo, idx === shelfHeights.length - 1 ? rackBlueMat : oakMat);
    shelf.position.set(0, sy, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    rackGroup.add(shelf);
  });

  const rackSlots: THREE.Group[] = [];
  for (let tier = 0; tier < 3; tier++) {
    const sy = shelfHeights[tier] + 0.12;
    for (let col = 0; col < 5; col++) {
      const sx = -1.04 + col * 0.52;
      for (let row = 0; row < 2; row++) {
        const half = createHalfCoreMesh(rockMat, cutFaceMat, 0.42);
        half.position.set(sx, sy + row * 0.14, row === 0 ? 0.08 : -0.06);
        half.rotation.y = Math.PI / 2;
        half.visible = false;
        rackGroup.add(half);
        rackSlots.push(half);
      }
    }
  }
  root.add(rackGroup);

  // --- 5. ONE Shared Fiery Matte-Orange 105°C Drying Oven ---
  const ovenGroup = new THREE.Group();
  ovenGroup.position.set(3.75, 0, ovenZ);

  const oBase = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.65, 1.56), gunmetalMat);
  oBase.position.set(0, 0.325, 0);
  oBase.castShadow = true;
  ovenGroup.add(oBase);

  const oBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.48, 1.72), ovenOrangeMat);
  oBody.position.set(0, 1.38, 0);
  oBody.castShadow = true;
  ovenGroup.add(oBody);

  const oTopRim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 1.82), gunmetalMat);
  oTopRim.position.set(0, 2.15, 0);
  ovenGroup.add(oTopRim);

  const oWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.12), gunmetalMat);
  oWindowFrame.position.set(0, 1.24, 0.85);
  ovenGroup.add(oWindowFrame);

  const oGlowPane = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.42, 0.08), ovenGlowMat);
  oGlowPane.position.set(0, 1.24, 0.88);
  ovenGroup.add(oGlowPane);

  const mouthGeo = new THREE.BoxGeometry(0.1, 0.44, 0.92);
  const mouthIn = new THREE.Mesh(mouthGeo, ovenGlowMat);
  mouthIn.position.set(-0.92, 0.96, 0);
  ovenGroup.add(mouthIn);
  const mouthOut = new THREE.Mesh(mouthGeo, ovenGlowMat);
  mouthOut.position.set(0.92, 0.96, 0);
  ovenGroup.add(mouthOut);

  const oCtrl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.1), steelMat);
  oCtrl.position.set(0.66, 1.78, 0.87);
  ovenGroup.add(oCtrl);
  const oLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffc857, emissive: 0xff9f1c, emissiveIntensity: 1.4 })
  );
  oLed.position.set(0.66, 1.84, 0.92);
  ovenGroup.add(oLed);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 1.15, 10), gunmetalMat);
  chimney.position.set(-0.35, 2.72, -0.25);
  chimney.castShadow = true;
  ovenGroup.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), steelMat);
  chimneyCap.position.set(-0.35, 3.36, -0.25);
  ovenGroup.add(chimneyCap);

  root.add(ovenGroup);

  // --- 6. Animated Yellow Mini Forklift ---
  const forklift = createForklift(
    sawYellowMat,
    gunmetalMat,
    wheelMat,
    workerMats.skin,
    workerMats.helmet,
    workerMats.overalls,
    driedCrateMat
  );
  const palletStop = new THREE.Vector3(4.65, 0, 2.38);
  const dockStop = new THREE.Vector3(2.05, 0, 2.98);
  forklift.group.position.copy(palletStop);
  forklift.group.rotation.y = Math.PI;
  root.add(forklift.group);

  // --- Dynamic Entities: Workers, Splitting Cores, Sparks/Water, Steam Puffs ---
  const workers: WorkerActor[] = [];
  const syncWorkers = (targetRaw: number) => {
    const targetCount = Math.max(2, Math.min(6, targetRaw));
    while (workers.length < targetCount) {
      const idx = workers.length;
      const useSouth = idx % 2 === 1;
      const pPos = new THREE.Vector3(-4.2, 0, useSouth ? 1.05 : -0.35);
      const dPos = new THREE.Vector3(-3.45, 0, useSouth ? laneSouthZ - 0.2 : laneNorthZ + 0.35);
      const w = createKesishWorker(workerMats, pPos, dPos, (idx * 0.37) % 1);
      workers.push(w);
      root.add(w.group);
    }
    workers.forEach((w, idx) => {
      w.group.visible = idx < targetCount;
    });
  };
  syncWorkers(2);

  const rawCores: { mesh: THREE.Group; x: number; laneZ: number; cutX: number }[] = [];
  const archiveHalves: { mesh: THREE.Group; z: number }[] = [];
  const ovenHalves: {
    mesh: THREE.Group;
    x: number;
    z: number;
    stage: 'toMerge' | 'merging' | 'toOven' | 'insideOven' | 'exiting';
    ovenTimer: number;
  }[] = [];
  const waitingCrates: THREE.Mesh[] = [];
  const particles: Particle[] = [];

  // Seed initial pipeline items
  {
    const c = createWholeCoreMesh(rockMat, rockEndMat);
    c.position.set(-3.1, beltY + 0.145, laneNorthZ);
    root.add(c);
    rawCores.push({ mesh: c, x: -3.1, laneZ: laneNorthZ, cutX: -2.05 });

    const h = createHalfCoreMesh(rockMat, cutFaceMat, 0.54);
    h.position.set(1.2, beltY + 0.08, laneNorthZ);
    root.add(h);
    ovenHalves.push({ mesh: h, x: 1.2, z: laneNorthZ, stage: 'toMerge', ovenTimer: 0 });
  }

  const addWaitingCrate = () => {
    if (waitingCrates.length >= 6) return;
    const idx = waitingCrates.length;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.5), driedCrateMat);
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    crate.position.set(5.1 + col * 0.52, 0.34 + row * 0.36, 1.3);
    crate.castShadow = true;
    root.add(crate);
    waitingCrates.push(crate);
  };
  addWaitingCrate();

  const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd15c });
  const waterGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  const waterMat = new THREE.MeshBasicMaterial({ color: 0x9ce2ff });
  const steamGeo = new THREE.IcosahedronGeometry(0.18, 0);
  const steamBaseMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f8,
    transparent: true,
    opacity: 0.7,
    roughness: 1,
  });

  const spawnCutBurst = (bx: number, bz: number) => {
    if (particles.length > 26) return;
    for (let i = 0; i < 6; i++) {
      const isWater = i % 2 === 0;
      const m = new THREE.Mesh(isWater ? waterGeo : sparkGeo, isWater ? waterMat : sparkMat);
      m.position.set(
        bx + (Math.random() - 0.5) * 0.14,
        beltY + 0.25,
        bz + (Math.random() - 0.5) * 0.18
      );
      root.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.8,
          1.5 + Math.random() * 1.6,
          (Math.random() - 0.5) * 1.7
        ),
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
        kind: isWater ? 'water' : 'spark',
      });
    }
  };

  const spawnSteamPuff = () => {
    if (particles.length > 26) return;
    const m = new THREE.Mesh(steamGeo, steamBaseMat.clone());
    m.position.set(
      3.4 + (Math.random() - 0.5) * 0.15,
      3.44,
      ovenZ - 0.25 + (Math.random() - 0.5) * 0.15
    );
    m.scale.setScalar(0.55 + Math.random() * 0.3);
    root.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.25,
        0.9 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.2
      ),
      life: 0,
      maxLife: 1.7,
      kind: 'steam',
    });
  };

  let flState: 'idle' | 'toDock' | 'delivering' | 'toPallet' = 'idle';
  let flTimer = 0;
  let steamAcc = 0;
  let spawnSlotCursor = 0;
  const dirVec = new THREE.Vector3();

  const update = (dt: number, nowMs: number, params: KesishUpdateParams) => {
    if (!root.visible) return;

    const activeSawCount = Math.max(1, Math.min(sawUnits.length, params.sawSlots || 1));
    const globalMult = params.boostActive ? 2.0 : 1.0;
    const sawSpeed = (0.85 + (params.sawLevel - 1) * 0.22) * globalMult;
    const ovenSpeed = (0.9 + (params.ovenLevel - 1) * 0.22) * globalMult;
    const beltSpeed = (0.95 + (params.sawLevel - 1) * 0.14) * globalMult;

    syncWorkers(params.workerCount);

    // Sync expandable saw slots + visual upgrade tiers on ALL active saws & shared 105°C oven
    for (let i = 0; i < sawUnits.length; i++) {
      const su = sawUnits[i];
      const active = i < activeSawCount;
      su.group.visible = active;
      su.emptyPad.visible = !active;
      if (active) {
        su.blade.rotation.z -= dt * (6.5 + params.sawLevel * 1.4) * globalMult;
        applyUpgradeVisualTier(su.group, params.sawLevel);
      }
    }
    applyUpgradeVisualTier(ovenGroup, params.ovenLevel);

    const visibleRackCount = Math.min(rackSlots.length, Math.max(4, params.halfCoresStored));
    for (let i = 0; i < rackSlots.length; i++) {
      rackSlots[i].visible = i < visibleRackCount;
    }

    beltTexMain.offset.x -= dt * 0.72 * beltSpeed;
    beltTexSide.offset.x -= dt * 0.55 * sawSpeed;

    // Workers carrying whole granite cores to active saw lanes
    for (let i = 0; i < workers.length; i++) {
      const w = workers[i];
      if (!w.group.visible) continue;
      const wSpeed = w.speed * globalMult;

      if (w.phase === 'toPallet') {
        w.t += dt * wSpeed * 0.9;
        w.group.position.lerpVectors(w.dropPos, w.palletPos, Math.min(1, w.t));
        const ang = Math.atan2(w.palletPos.x - w.dropPos.x, w.palletPos.z - w.dropPos.z);
        w.group.rotation.y = ang;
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
        const ang = Math.atan2(w.dropPos.x - w.palletPos.x, w.dropPos.z - w.palletPos.z);
        w.group.rotation.y = ang;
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
        if (w.t >= 0.45 && w.carriedCore.visible) {
          w.carriedCore.visible = false;
          if (rawCores.length < 3 + activeSawCount) {
            const targetSlot = sawUnits[spawnSlotCursor % activeSawCount];
            spawnSlotCursor++;
            const core = createWholeCoreMesh(rockMat, rockEndMat);
            core.position.set(-3.4, beltY + 0.145, targetSlot.z);
            root.add(core);
            rawCores.push({ mesh: core, x: -3.4, laneZ: targetSlot.z, cutX: targetSlot.x });
          }
        }
        if (w.t >= 1) {
          w.phase = 'toPallet';
          w.t = 0;
        }
      }
    }

    // Cores splitting into 2 halves at their assigned diamond saw slot
    for (let i = rawCores.length - 1; i >= 0; i--) {
      const rc = rawCores[i];
      rc.x += dt * beltSpeed * 0.96;
      rc.mesh.position.x = rc.x;
      if (rc.x >= rc.cutX) {
        root.remove(rc.mesh);
        disposeTransientGroup(rc.mesh);
        rawCores.splice(i, 1);

        spawnCutBurst(rc.cutX, rc.laneZ);

        if (archiveHalves.length < 4) {
          const halfA = createHalfCoreMesh(rockMat, cutFaceMat, 0.48);
          halfA.position.set(sideX, beltY + 0.08, laneNorthZ - 0.25);
          halfA.rotation.y = Math.PI / 2;
          root.add(halfA);
          archiveHalves.push({ mesh: halfA, z: laneNorthZ - 0.25 });
        }

        const halfB = createHalfCoreMesh(rockMat, cutFaceMat, 0.52);
        halfB.position.set(rc.cutX + 0.32, beltY + 0.08, rc.laneZ);
        root.add(halfB);
        ovenHalves.push({
          mesh: halfB,
          x: rc.cutX + 0.32,
          z: rc.laneZ,
          stage: 'toMerge',
          ovenTimer: 0,
        });
      }
    }

    for (let i = archiveHalves.length - 1; i >= 0; i--) {
      const ah = archiveHalves[i];
      ah.z -= dt * sawSpeed * 0.95;
      ah.mesh.position.z = ah.z;
      if (ah.z <= -3.15) {
        root.remove(ah.mesh);
        disposeTransientGroup(ah.mesh);
        archiveHalves.splice(i, 1);
      }
    }

    for (let i = ovenHalves.length - 1; i >= 0; i--) {
      const oh = ovenHalves[i];
      if (oh.stage === 'toMerge') {
        oh.x += dt * beltSpeed * 1.05;
        oh.mesh.position.x = oh.x;
        if (oh.x >= 2.3) {
          oh.x = 2.3;
          oh.stage = 'merging';
        }
      } else if (oh.stage === 'merging') {
        const dz = ovenZ - oh.z;
        const step = dt * beltSpeed * 1.15;
        if (Math.abs(dz) <= step) {
          oh.z = ovenZ;
          oh.mesh.position.z = ovenZ;
          oh.stage = 'toOven';
        } else {
          oh.z += Math.sign(dz) * step;
          oh.mesh.position.z = oh.z;
        }
      } else if (oh.stage === 'toOven') {
        oh.x += dt * beltSpeed * 0.98;
        oh.mesh.position.x = oh.x;
        if (oh.x >= 2.95) {
          oh.stage = 'insideOven';
          oh.mesh.visible = false;
          oh.ovenTimer = 0;
        }
      } else if (oh.stage === 'insideOven') {
        oh.ovenTimer += dt * ovenSpeed;
        if (oh.ovenTimer >= 1.15) {
          oh.stage = 'exiting';
          oh.x = 4.65;
          oh.mesh.position.set(oh.x, beltY + 0.08, ovenZ);
          oh.mesh.visible = true;
          oh.mesh.children.forEach((child) => {
            if (child instanceof THREE.Mesh) child.material = driedCrateMat;
          });
        }
      } else {
        oh.x += dt * beltSpeed * 1.0;
        oh.mesh.position.x = oh.x;
        if (oh.x >= 5.42) {
          root.remove(oh.mesh);
          disposeTransientGroup(oh.mesh);
          ovenHalves.splice(i, 1);
          addWaitingCrate();
        }
      }
    }

    steamAcc += dt * (params.boostActive ? 2.1 : 1.0);
    if (steamAcc >= 0.48) {
      steamAcc = 0;
      spawnSteamPuff();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      const frac = p.life / p.maxLife;
      if (frac >= 1) {
        root.remove(p.mesh);
        if (p.kind === 'steam') (p.mesh.material as THREE.Material).dispose();
        particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.kind === 'steam') {
        p.mesh.scale.setScalar(0.55 + frac * 1.1);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - frac) * 0.62;
      } else {
        p.vel.y -= 6.8 * dt;
        p.mesh.scale.setScalar(1 - frac * 0.6);
      }
    }

    // Mini Forklift loop
    const flSpeed = (2.1 + (params.ovenLevel - 1) * 0.25) * globalMult;
    if (flState === 'idle') {
      forklift.group.position.lerp(palletStop, dt * 3);
      if (waitingCrates.length > 0) {
        const crate = waitingCrates.pop()!;
        root.remove(crate);
        crate.geometry.dispose();
        forklift.carriedCrate.visible = true;
        flState = 'toDock';
        flTimer = 0;
      }
    } else if (flState === 'toDock') {
      dirVec.copy(dockStop).sub(forklift.group.position);
      const dist = dirVec.length();
      if (dist < 0.08) {
        flState = 'delivering';
        flTimer = 0;
      } else {
        dirVec.normalize();
        forklift.group.position.addScaledVector(dirVec, Math.min(dist, flSpeed * dt));
        forklift.group.rotation.y = Math.atan2(dirVec.x, dirVec.z);
        forklift.wheels.forEach((w) => (w.rotation.x += dt * flSpeed * 5));
      }
    } else if (flState === 'delivering') {
      flTimer += dt * globalMult;
      if (flTimer >= 0.35 && forklift.carriedCrate.visible) {
        forklift.carriedCrate.visible = false;
      }
      if (flTimer >= 0.72) flState = 'toPallet';
    } else {
      dirVec.copy(palletStop).sub(forklift.group.position);
      const dist = dirVec.length();
      if (dist < 0.08) {
        flState = 'idle';
      } else {
        dirVec.normalize();
        forklift.group.position.addScaledVector(dirVec, Math.min(dist, flSpeed * dt));
        forklift.group.rotation.y = Math.atan2(dirVec.x, dirVec.z);
        forklift.wheels.forEach((w) => (w.rotation.x += dt * flSpeed * 5));
      }
    }
  };

  return { group: root, update };
}
