import * as THREE from 'three';
import {
  applyUpgradeVisualTier,
  createBeltTexture,
  createDashedZoneGroup,
  createEmptySlotPad,
  createHalfCoreMesh,
  createHazardStripeTexture,
  createPallet,
  createSealedPouchMesh,
  disposeTransientGroup,
} from './shared';

export interface OmborUpdateParams {
  archiveCount: number;
  duplicateCount: number;
  shelfLevel: number;
  rackSlots: number;
  workerCount: number;
  arbitrationPending: boolean;
  boostActive: boolean;
}

export interface OmborRoomInstance {
  group: THREE.Group;
  update: (dt: number, nowMs: number, params: OmborUpdateParams) => void;
  triggerAuditFlash: () => void;
}

interface CartWorkerActor {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  wheels: THREE.Mesh[];
  waypoints: THREE.Vector3[];
  segIdx: number;
  segT: number;
  speed: number;
  bobOffset: number;
}

interface BeltPacket {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  pos: number;
  end: number;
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

  const armGeo = new THREE.CapsuleGeometry(0.048, 0.22, 4, 8);
  for (const ax of [-0.19, 0.19]) {
    const arm = new THREE.Mesh(armGeo, mats.shirt);
    arm.position.set(ax, 0.64, workerOffsetZ + 0.17);
    arm.rotation.x = Math.PI * 0.42;
    arm.castShadow = true;
    group.add(arm);
  }

  // Wheeled Steel Hand Cart
  const cartDeck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.78), mats.steel);
  cartDeck.position.set(0, 0.24, 0.3);
  cartDeck.castShadow = true;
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
  ] as [number, number][]) {
    const w = new THREE.Mesh(wheelGeo, mats.wheel);
    w.position.set(wx, 0.1, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  if (mode !== 'lab') {
    const cargoCore = new THREE.Group();
    cargoCore.position.set(0, 0.29, 0.32);
    for (let i = 0; i < 2; i++) {
      const half = createHalfCoreMesh(mats.rock, mats.cutFace, 0.44, 0.11);
      half.position.set(0, 0.08, i === 0 ? -0.14 : 0.14);
      cargoCore.add(half);
    }
    group.add(cargoCore);
  } else {
    const cargoPouch = new THREE.Group();
    cargoPouch.position.set(0, 0.29, 0.32);
    for (let i = 0; i < 2; i++) {
      const p = createSealedPouchMesh(mats.pouch, mats.teal, mats.yellow);
      p.position.set(0, i * 0.12, 0);
      cargoPouch.add(p);
    }
    group.add(cargoPouch);
  }

  group.position.copy(waypoints[0]);

  return {
    group,
    leftLeg,
    rightLeg,
    wheels,
    waypoints,
    segIdx: 0,
    segT: startT,
    speed: 0.45 + Math.random() * 0.1,
    bobOffset: Math.random() * Math.PI * 2,
  };
}

export function buildOmborInterior(
  disposableTextures: THREE.Texture[],
  scale = 0.48
): OmborRoomInstance {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const beltTexIn = createBeltTexture(disposableTextures, 3);
  const beltTexOut = createBeltTexture(disposableTextures, 3);
  const beltTexLab = createBeltTexture(disposableTextures, 3);
  beltTexLab.rotation = -Math.PI / 2;
  beltTexLab.center.set(0.5, 0.5);
  const hazardTex = createHazardStripeTexture(disposableTextures, 3);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.56, metalness: 0.24 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x424d5a, roughness: 0.54, metalness: 0.3 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd0dae3, roughness: 0.3, metalness: 0.55 });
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

  // --- Two Equal Side-by-Side Bays (Left: 1/2 Kern Arxiv, Right: Dublikat & Zaxira) ---
  const leftBayZone = createDashedZoneGroup(6.8, 5.7, 0xf5b82e);
  leftBayZone.position.set(-4.3, 0, -1.35);
  root.add(leftBayZone);

  const rightBayZone = createDashedZoneGroup(6.8, 5.7, 0x38bdf8);
  rightBayZone.position.set(4.3, 0, -1.35);
  root.add(rightBayZone);

  // Subtle bay floor divider strip + twin structural steel I-beam columns along X = 0
  const dividerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.015, 5.6),
    new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.65 })
  );
  dividerStrip.position.set(0.0, 0.014, -1.35);
  root.add(dividerStrip);

  for (const cz of [-3.95, -1.35]) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.36), hazardMat);
    colBase.position.set(0.0, 0.06, cz);
    root.add(colBase);
    const colPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.15, 0.24), steelMat);
    colPost.position.set(0.0, 1.12, cz);
    colPost.castShadow = true;
    root.add(colPost);
  }

  // Direct South YUK QABUL Receiving Apron (inside wide double front loading doors)
  const yukQabulZone = createDashedZoneGroup(6.4, 1.75, 0xf5b82e);
  yukQabulZone.position.set(0.0, 0, 3.55);
  root.add(yukQabulZone);

  const dockHazardStrip = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.025, 0.26), hazardMat);
  dockHazardStrip.position.set(0.0, 0.015, 4.5);
  dockHazardStrip.receiveShadow = true;
  root.add(dockHazardStrip);

  const arbitrajZone = createDashedZoneGroup(2.35, 1.9, 0xf5b82e);
  arbitrajZone.position.set(0.0, 0, 1.1);
  root.add(arbitrajZone);

  // --- 1. Direct YUK QABUL Receiving Conveyor, North Corridor Hub Belt & West/East Lab Pass-Throughs ---
  const beltY = 0.72;

  // Direct South YUK QABUL receiving roller conveyor coming straight in from the loading canopy
  const dockConvFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 1.85), steelMat);
  dockConvFrame.position.set(0.0, beltY - 0.08, 3.6);
  dockConvFrame.castShadow = true;
  root.add(dockConvFrame);
  const dockConvBelt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 1.85), beltLabMat);
  dockConvBelt.position.set(0.0, beltY, 3.6);
  root.add(dockConvBelt);

  // Incoming raw core oak pallets flanking YUK QABUL receiving conveyor
  for (const px of [-2.25, 2.25]) {
    const pal = createPallet(oakMat, darkOakMat);
    pal.position.set(px, 0, 3.55);
    root.add(pal);
    for (const [ox, oy, oz] of [
      [-0.32, 0.32, 0.0],
      [0.32, 0.32, 0.0],
      [0.0, 0.64, 0.0],
    ] as [number, number, number][]) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.48), oakMat);
      crate.position.set(px + ox, oy, 3.55 + oz);
      crate.castShadow = true;
      root.add(crate);
    }
  }

  // North corridor transfer gantry & conveyor stub (connects Ombor <-> Kesish & Maydalash)
  const northConvFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.35), steelMat);
  northConvFrame.position.set(-1.35, beltY - 0.08, -4.1);
  northConvFrame.castShadow = true;
  root.add(northConvFrame);
  const northConvBelt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.35), beltLabMat);
  northConvBelt.position.set(-1.35, beltY, -4.1);
  root.add(northConvBelt);

  const northOutFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.35), steelMat);
  northOutFrame.position.set(1.35, beltY - 0.08, -4.1);
  northOutFrame.castShadow = true;
  root.add(northOutFrame);
  const northOutBelt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.35), beltLabMat);
  northOutBelt.position.set(1.35, beltY, -4.1);
  root.add(northOutBelt);

  // West & East glass-winged stainless transfer conveyors directly into Lab #1 and Lab #2
  const addSideLabTransfer = (xSign: -1 | 1) => {
    const gate = new THREE.Group();
    gate.position.set(xSign * 7.85, 0, 1.85);
    for (const lz of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), tealMat);
      post.position.set(0, 0.75, lz);
      gate.add(post);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, 0.05), glassTealMat);
      wing.position.set(-xSign * 0.35, 0.7, lz);
      gate.add(wing);
    }
    root.add(gate);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.76), stainlessMat);
    frame.position.set(xSign * 7.35, beltY - 0.08, 1.85);
    frame.castShadow = true;
    root.add(frame);
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.05, 0.64),
      xSign === -1 ? beltInMat : beltOutMat
    );
    belt.position.set(xSign * 7.35, beltY, 1.85);
    root.add(belt);
  };
  addSideLabTransfer(-1);
  addSideLabTransfer(1);

  // --- 2. Six Buyable Oak-and-Cobalt Rack Slots Across Two Equal Side-by-Side Bays (`Stelaj +`) ---
  const buildExpandableRack = (cx: number, cz: number, kind: 'archive' | 'duplicate') => {
    const rg = new THREE.Group();
    rg.position.set(cx, 0, cz);
    const rw = 4.0;
    const rd = 0.94;
    const baseH = 2.48;

    const upGeo = new THREE.BoxGeometry(0.12, baseH, 0.12);
    for (const rx of [-rw / 2, 0, rw / 2]) {
      for (const rz of [-rd / 2, rd / 2]) {
        const up = new THREE.Mesh(upGeo, rackBlueMat);
        up.position.set(rx, baseH / 2, rz);
        up.castShadow = true;
        rg.add(up);
      }
    }

    const shelfHeights = [0.35, 1.0, 1.65, 2.34];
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
        const sx = -1.6 + col * 0.64;
        for (let row = 0; row < 2; row++) {
          const item =
            kind === 'archive'
              ? createHalfCoreMesh(rockMat, cutFaceMat, 0.44, 0.11)
              : createDuplicateTray(stainlessMat, rockMat, rackBlueMat);
          item.position.set(sx, sy + (kind === 'archive' ? 0.06 : 0), row === 0 ? 0.19 : -0.19);
          if (kind === 'archive') item.rotation.y = Math.PI / 2;
          item.visible = false;
          rg.add(item);
          slots.push(item);
        }
      }
    }

    const expansionTier = new THREE.Group();
    for (const rx of [-rw / 2, 0, rw / 2]) {
      for (const rz of [-rd / 2, rd / 2]) {
        const ext = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.11), rackBlueMat);
        ext.position.set(rx, baseH + 0.34, rz);
        expansionTier.add(ext);
      }
    }
    const extShelf = new THREE.Mesh(shelfGeo, oakMat);
    extShelf.position.set(0, baseH + 0.5, 0);
    expansionTier.add(extShelf);
    for (let col = 0; col < 5; col++) {
      const sx = -1.4 + col * 0.7;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.24, 0.58),
        kind === 'archive' ? darkOakMat : stainlessMat
      );
      box.position.set(sx, baseH + 0.68, 0);
      box.castShadow = true;
      expansionTier.add(box);
    }
    expansionTier.visible = false;
    rg.add(expansionTier);

    root.add(rg);
    return { group: rg, slots, expansionTier, kind };
  };

  // Alternating Left Bay (archive) & Right Bay (duplicate) slots so every `Stelaj +` balances both bays
  const rackSlotSpecs: { x: number; z: number; kind: 'archive' | 'duplicate' }[] = [
    { x: -4.3, z: -3.35, kind: 'archive' },
    { x: 4.3, z: -3.35, kind: 'duplicate' },
    { x: -4.3, z: -1.35, kind: 'archive' },
    { x: 4.3, z: -1.35, kind: 'duplicate' },
    { x: -4.3, z: 0.65, kind: 'archive' },
    { x: 4.3, z: 0.65, kind: 'duplicate' },
  ];

  const rackUnits = rackSlotSpecs.map((spec) => {
    const emptyPad = createEmptySlotPad(
      4.25,
      1.18,
      spec.kind === 'archive' ? 0xf5b82e : 0x38bdf8
    );
    emptyPad.position.set(spec.x, 0.006, spec.z);
    root.add(emptyPad);

    const rack = buildExpandableRack(spec.x, spec.z, spec.kind);
    return { ...rack, emptyPad };
  });

  // --- 3. Central ARBITRAJ Inspection Desk with Overhead Lamp Arch & Pulsing Ring ---
  const arbitrajGroup = new THREE.Group();
  arbitrajGroup.position.set(0.0, 0, 1.1);

  const legGeo = new THREE.BoxGeometry(0.1, 0.84, 0.1);
  for (const tx of [-0.82, 0.82]) {
    for (const tz of [-0.5, 0.5]) {
      const leg = new THREE.Mesh(legGeo, gunmetalMat);
      leg.position.set(tx, 0.42, tz);
      leg.castShadow = true;
      arbitrajGroup.add(leg);
    }
  }
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 1.2), oakMat);
  tableTop.position.set(0, 0.88, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  arbitrajGroup.add(tableTop);

  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), steelMat);
  archLeft.position.set(-0.78, 1.32, -0.44);
  arbitrajGroup.add(archLeft);
  const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), steelMat);
  archRight.position.set(0.78, 1.32, -0.44);
  arbitrajGroup.add(archRight);
  const lampHood = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.24), yellowMat);
  lampHood.position.set(0, 1.72, -0.4);
  lampHood.castShadow = true;
  arbitrajGroup.add(lampHood);

  const inspectCore = createHalfCoreMesh(rockMat, cutFaceMat, 0.44, 0.11);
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

  const alertRingMat = new THREE.MeshStandardMaterial({
    color: 0xffc83d,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.9,
    roughness: 0.25,
  });
  const alertRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.065, 10, 36), alertRingMat);
  alertRing.rotation.x = Math.PI / 2;
  alertRing.position.set(0, 0.06, 0);
  arbitrajGroup.add(alertRing);

  root.add(arbitrajGroup);

  // --- 4. Animated Workers Pushing Hand Carts Across Both Equal Bays & YUK QABUL ---
  const workerRoutes: { mode: 'archive' | 'maydalash' | 'lab'; pts: THREE.Vector3[] }[] = [
    {
      mode: 'archive',
      pts: [
        new THREE.Vector3(-1.45, 0, 2.3),
        new THREE.Vector3(-6.95, 0, 2.3),
        new THREE.Vector3(-6.95, 0, -2.35),
        new THREE.Vector3(-1.45, 0, -2.35),
      ],
    },
    {
      mode: 'lab',
      pts: [
        new THREE.Vector3(1.45, 0, 2.3),
        new THREE.Vector3(6.95, 0, 2.3),
        new THREE.Vector3(6.95, 0, -2.35),
        new THREE.Vector3(1.45, 0, -2.35),
      ],
    },
    {
      mode: 'maydalash',
      pts: [
        new THREE.Vector3(-3.2, 0, 2.45),
        new THREE.Vector3(3.2, 0, 2.45),
        new THREE.Vector3(1.45, 0, -0.35),
        new THREE.Vector3(-1.45, 0, -0.35),
      ],
    },
  ];

  const workers: CartWorkerActor[] = [];
  const syncWorkers = (targetRaw: number) => {
    const targetCount = Math.max(2, Math.min(6, targetRaw));
    while (workers.length < targetCount) {
      const idx = workers.length;
      const route = workerRoutes[idx % workerRoutes.length];
      const w = createCartPushingWorker(workerMats, route.pts, route.mode, (idx * 0.33) % 1);
      workers.push(w);
      root.add(w.group);
    }
    workers.forEach((w, idx) => {
      w.group.visible = idx < targetCount;
    });
  };
  syncWorkers(2);

  // Live conveyor packets across YUK QABUL, North Corridor, and Lab transfer belts
  const packets: BeltPacket[] = [];
  const spawnBeltPacket = (door: 'yukQabul' | 'northIn' | 'northOut' | 'labWest') => {
    if (door === 'yukQabul') {
      const mesh = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.38), orangeMat);
      crate.position.y = 0.12;
      crate.castShadow = true;
      mesh.add(crate);
      mesh.position.set(0.0, beltY + 0.03, 4.45);
      root.add(mesh);
      packets.push({ mesh, axis: 'z', dir: -1, pos: 4.45, end: 2.75 });
    } else if (door === 'northIn') {
      const mesh = createHalfCoreMesh(rockMat, cutFaceMat, 0.44, 0.11);
      mesh.position.set(-1.35, beltY + 0.09, -4.65);
      root.add(mesh);
      packets.push({ mesh, axis: 'z', dir: 1, pos: -4.65, end: -3.5 });
    } else if (door === 'northOut') {
      const mesh = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.34), orangeMat);
      crate.position.y = 0.11;
      crate.castShadow = true;
      mesh.add(crate);
      mesh.position.set(1.35, beltY + 0.03, -3.5);
      root.add(mesh);
      packets.push({ mesh, axis: 'z', dir: -1, pos: -3.5, end: -4.65 });
    } else {
      const mesh = createSealedPouchMesh(pouchMat, tealMat, yellowMat);
      mesh.position.set(-6.65, beltY + 0.03, 1.85);
      root.add(mesh);
      packets.push({ mesh, axis: 'x', dir: -1, pos: -6.65, end: -8.05 });
    }
  };
  spawnBeltPacket('yukQabul');
  spawnBeltPacket('northIn');
  spawnBeltPacket('labWest');

  let packetAcc = 0;

  let auditFlash = 0;
  const triggerAuditFlash = () => {
    auditFlash = 1.2;
  };

  const update = (dt: number, nowMs: number, params: OmborUpdateParams) => {
    if (!root.visible) return;
    const globalMult = params.boostActive ? 2.0 : 1.0;
    const activeRackCount = Math.max(2, Math.min(rackUnits.length, params.rackSlots || 2));

    syncWorkers(params.workerCount);

    // Sync expandable rackSlots across both equal bays + apply visual upgrade tiers
    let archiveRemaining = Math.max(10, params.archiveCount);
    let dupRemaining = Math.max(8, params.duplicateCount);

    for (let i = 0; i < rackUnits.length; i++) {
      const ru = rackUnits[i];
      const active = i < activeRackCount;
      ru.group.visible = active;
      ru.emptyPad.visible = !active;
      if (active) {
        ru.expansionTier.visible = params.shelfLevel >= 2;
        applyUpgradeVisualTier(ru.group, params.shelfLevel);

        const countForThisRack =
          ru.kind === 'archive'
            ? Math.min(ru.slots.length, Math.max(6, archiveRemaining))
            : Math.min(ru.slots.length, Math.max(5, dupRemaining));
        for (let s = 0; s < ru.slots.length; s++) {
          ru.slots[s].visible = s < countForThisRack;
        }
        if (ru.kind === 'archive') archiveRemaining = Math.max(6, archiveRemaining - 12);
        else dupRemaining = Math.max(5, dupRemaining - 12);
      }
    }
    applyUpgradeVisualTier(arbitrajGroup, params.shelfLevel);

    if (auditFlash > 0) auditFlash = Math.max(0, auditFlash - dt);
    alertRing.visible = params.arbitrationPending || auditFlash > 0;
    if (auditFlash > 0) {
      const s = 1 + (1.2 - auditFlash) * 0.5;
      alertRing.scale.set(s, s, 1);
      alertRingMat.emissiveIntensity = 1.5 + auditFlash * 1.6;
    } else if (params.arbitrationPending) {
      alertRingMat.emissiveIntensity = 1.5;
      const pulse = 1 + Math.sin(nowMs * 0.0055) * 0.09;
      alertRing.scale.set(pulse, pulse, 1);
    }

    beltTexIn.offset.x -= dt * 0.65 * globalMult;
    beltTexOut.offset.x -= dt * 0.65 * globalMult;
    beltTexLab.offset.x -= dt * 0.65 * globalMult;

    packetAcc += dt * globalMult;
    if (packetAcc >= 1.5) {
      packetAcc = 0;
      const choices: ('yukQabul' | 'northIn' | 'northOut' | 'labWest')[] = [
        'yukQabul',
        'northIn',
        'northOut',
        'labWest',
      ];
      const pick = choices[Math.floor((nowMs / 1000) % choices.length)];
      if (packets.length < 7) spawnBeltPacket(pick);
    }

    for (let i = packets.length - 1; i >= 0; i--) {
      const pk = packets[i];
      pk.pos += pk.dir * dt * 0.95 * globalMult;
      if (pk.axis === 'x') pk.mesh.position.x = pk.pos;
      else pk.mesh.position.z = pk.pos;
      const done = pk.dir === 1 ? pk.pos >= pk.end : pk.pos <= pk.end;
      if (done) {
        root.remove(pk.mesh);
        disposeTransientGroup(pk.mesh);
        packets.splice(i, 1);
      }
    }

    workers.forEach((w) => {
      if (!w.group.visible) return;
      const nextIdx = (w.segIdx + 1) % w.waypoints.length;
      w.segT += dt * w.speed * globalMult;
      if (w.segT >= 1) {
        w.segT -= 1;
        w.segIdx = nextIdx;
      }
      const cA = w.waypoints[w.segIdx];
      const cB = w.waypoints[(w.segIdx + 1) % w.waypoints.length];
      w.group.position.lerpVectors(cA, cB, Math.min(1, w.segT));
      w.group.rotation.y = Math.atan2(cB.x - cA.x, cB.z - cA.z);

      const swing = Math.sin(nowMs * 0.011 * globalMult + w.bobOffset) * 0.42;
      w.leftLeg.rotation.x = swing;
      w.rightLeg.rotation.x = -swing;
      w.wheels.forEach((wh) => (wh.rotation.x += dt * 4.5 * globalMult));
    });
  };

  return { group: root, update, triggerAuditFlash };
}
