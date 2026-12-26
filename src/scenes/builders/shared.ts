import * as THREE from 'three';

export function createBeltTexture(
  disposables: THREE.Texture[],
  repeatX = 4
): THREE.CanvasTexture {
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
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function createCleanLabBeltTexture(
  disposables: THREE.Texture[],
  repeatX = 3
): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2e8b57';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = '#257347';
    ctx.fillRect(x, 0, 6, h);
    ctx.fillStyle = '#3da86d';
    ctx.fillRect(x + 6, 0, 3, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function createHazardStripeTexture(
  disposables: THREE.Texture[],
  repeatX = 3
): THREE.CanvasTexture {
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
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function createRockStrataTexture(disposables: THREE.Texture[]): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b9196';
  ctx.fillRect(0, 0, w, h);

  const bands = [
    { y: 18, h: 10, c: '#747a80' },
    { y: 42, h: 5, c: '#b8b09c' },
    { y: 66, h: 14, c: '#6f757b' },
    { y: 94, h: 6, c: '#a89268' },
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
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(240,238,230,0.16)' : 'rgba(40,45,50,0.18)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function createDashedZoneGroup(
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
  const thickness = 0.085;
  const y = 0.015;

  const addLineX = (z: number) => {
    const count = Math.max(2, Math.floor((width + gap) / (dashLen + gap)));
    const step = width / count;
    const geo = new THREE.BoxGeometry(Math.min(dashLen, step * 0.65), 0.016, thickness);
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
    const geo = new THREE.BoxGeometry(thickness, 0.016, Math.min(dashLen, step * 0.65));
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

export function createPallet(woodMat: THREE.Material, darkWoodMat: THREE.Material): THREE.Group {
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

export function createWholeCoreMesh(rockMat: THREE.Material, endMat: THREE.Material): THREE.Group {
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

export function createHalfCoreMesh(
  rockMat: THREE.Material,
  cutFaceMat: THREE.Material,
  length = 0.52,
  radius = 0.13
): THREE.Group {
  const g = new THREE.Group();
  const halfGeo = new THREE.CylinderGeometry(radius, radius, length, 10, 1, false, 0, Math.PI);
  const halfMesh = new THREE.Mesh(halfGeo, rockMat);
  halfMesh.rotation.z = Math.PI / 2;
  halfMesh.rotation.x = Math.PI;
  halfMesh.castShadow = true;
  halfMesh.receiveShadow = true;
  g.add(halfMesh);

  const planeGeo = new THREE.PlaneGeometry(length, radius * 2);
  const face = new THREE.Mesh(planeGeo, cutFaceMat);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.002;
  face.receiveShadow = true;
  g.add(face);
  return g;
}

export function createSealedPouchMesh(
  pouchPaperMat: THREE.Material,
  tealBandMat: THREE.Material,
  labelDotMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.26), pouchPaperMat);
  body.position.y = 0.06;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.036, 0.05), tealBandMat);
  seal.position.set(0, 0.124, -0.09);
  g.add(seal);

  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.08), labelDotMat);
  dot.position.set(0.025, 0.124, 0.035);
  g.add(dot);
  return g;
}

export function createCrushedGravelTrayMesh(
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

export function disposeTransientGroup(group: THREE.Group): void {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.geometry) {
      child.geometry.dispose();
    }
  });
}

/**
 * Shared empty floor slot pad for buyable machine/rack expansion slots.
 */
export function createEmptySlotPad(
  width: number,
  depth: number,
  accentColor = 0xf5b82e
): THREE.Group {
  const g = new THREE.Group();
  const outline = createDashedZoneGroup(width, depth, accentColor);
  g.add(outline);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.018, depth * 0.72),
    new THREE.MeshStandardMaterial({
      color: 0x3b434f,
      roughness: 0.85,
      metalness: 0.15,
      transparent: true,
      opacity: 0.42,
    })
  );
  plate.position.y = 0.012;
  plate.receiveShadow = true;
  g.add(plate);

  // Subtle '+' cross marker on empty slot floor
  const crossMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const armLen = Math.min(width, depth) * 0.34;
  const armThick = Math.max(0.08, armLen * 0.2);
  const crossX = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.022, armThick), crossMat);
  crossX.position.y = 0.022;
  const crossZ = new THREE.Mesh(new THREE.BoxGeometry(armThick, 0.022, armLen), crossMat);
  crossZ.position.y = 0.022;
  g.add(crossX, crossZ);

  return g;
}

const UPGRADE_TIER_DECOR_NAME = '__upgradeTierDecor';

/**
 * Visibly evolves ANY 3D machine group based on its upgrade level:
 * - Lv.1–2 (tier 0): Starter matte look (no extra trim)
 * - Lv.3–4 (tier 1): Reinforced brushed-steel corner/skid armor + cyan-emerald status LEDs
 * - Lv.5+  (tier 2): Gold-accented pro dual-trim rails, corner crowns + dual amber-cyan beacons
 *
 * Idempotent & O(1) on unchanged frames; never mutates shared base materials.
 */
export function applyUpgradeVisualTier(group: THREE.Group, level: number): void {
  const tier = level >= 5 ? 2 : level >= 3 ? 1 : 0;
  if (group.userData.__upgradeTier === tier) return;
  group.userData.__upgradeTier = tier;

  let decor = group.getObjectByName(UPGRADE_TIER_DECOR_NAME) as THREE.Group | undefined;

  if (tier === 0) {
    if (decor) decor.visible = false;
    return;
  }

  // Compute & cache base machine local bounding box once (independent of parent transforms)
  if (!group.userData.__baseBounds) {
    if (decor) decor.visible = false;
    group.updateMatrixWorld(true);
    const invGroupWorld = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const box = new THREE.Box3();
    const meshBox = new THREE.Box3();
    const relMat = new THREE.Matrix4();

    group.traverse((obj) => {
      if (obj === decor) return;
      if (obj instanceof THREE.Mesh && obj.geometry) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          relMat.multiplyMatrices(invGroupWorld, obj.matrixWorld);
          meshBox.copy(obj.geometry.boundingBox).applyMatrix4(relMat);
          box.union(meshBox);
        }
      }
    });

    if (box.isEmpty()) {
      box.set(new THREE.Vector3(-0.6, 0, -0.6), new THREE.Vector3(0.6, 1.4, 0.6));
    }
    group.userData.__baseBounds = {
      minX: box.min.x,
      maxX: box.max.x,
      minY: Math.max(0, box.min.y),
      maxY: Math.max(0.5, box.max.y),
      minZ: box.min.z,
      maxZ: box.max.z,
    };
  }

  if (!decor) {
    const b = group.userData.__baseBounds as {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      minZ: number;
      maxZ: number;
    };
    const w = Math.max(0.5, b.maxX - b.minX);
    const h = Math.max(0.5, b.maxY - b.minY);
    const d = Math.max(0.5, b.maxZ - b.minZ);
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const baseY = b.minY;
    const crownY = Math.min(b.maxY, baseY + h * 0.86);

    decor = new THREE.Group();
    decor.name = UPGRADE_TIER_DECOR_NAME;

    // --- Tier 1 Group: Reinforced Brushed Steel Armor + Glowing Status LEDs ---
    const tier1 = new THREE.Group();
    tier1.name = '__tier1SteelLed';

    const steelArmorMat = new THREE.MeshStandardMaterial({
      color: 0xb6c4d4,
      roughness: 0.28,
      metalness: 0.72,
    });
    const darkSteelBracketMat = new THREE.MeshStandardMaterial({
      color: 0x3a4654,
      roughness: 0.36,
      metalness: 0.62,
    });
    const ledCyanMat = new THREE.MeshStandardMaterial({
      color: 0x4df9d8,
      emissive: 0x10e5b8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const pad = 0.04;
    const railH = Math.min(0.11, h * 0.08);
    const railT = Math.min(0.08, Math.min(w, d) * 0.065);

    // Reinforced lower skid rails around base
    const frontSkid = new THREE.Mesh(
      new THREE.BoxGeometry(w + pad * 2, railH, railT),
      steelArmorMat
    );
    frontSkid.position.set(cx, baseY + railH * 0.6, b.maxZ + pad * 0.5);
    frontSkid.castShadow = true;
    const backSkid = frontSkid.clone();
    backSkid.position.z = b.minZ - pad * 0.5;

    const leftSkid = new THREE.Mesh(
      new THREE.BoxGeometry(railT, railH, d + pad * 2),
      steelArmorMat
    );
    leftSkid.position.set(b.minX - pad * 0.5, baseY + railH * 0.6, cz);
    leftSkid.castShadow = true;
    const rightSkid = leftSkid.clone();
    rightSkid.position.x = b.maxX + pad * 0.5;
    tier1.add(frontSkid, backSkid, leftSkid, rightSkid);

    // 4 reinforced steel vertical corner bumpers
    const bumperH = Math.min(h * 0.72, 1.35);
    const bumperGeo = new THREE.BoxGeometry(railT * 1.15, bumperH, railT * 1.15);
    for (const sx of [b.minX - pad * 0.4, b.maxX + pad * 0.4]) {
      for (const sz of [b.minZ - pad * 0.4, b.maxZ + pad * 0.4]) {
        const corner = new THREE.Mesh(bumperGeo, darkSteelBracketMat);
        corner.position.set(sx, baseY + bumperH * 0.5, sz);
        corner.castShadow = true;
        tier1.add(corner);
      }
    }

    // Front glowing status LED bar + twin side status pips
    const ledBarW = Math.max(0.28, w * 0.52);
    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(ledBarW, railH * 0.62, railT * 0.65),
      ledCyanMat
    );
    ledBar.position.set(cx, baseY + Math.min(h * 0.62, bumperH * 0.85), b.maxZ + pad * 0.9);
    tier1.add(ledBar);

    const pipGeo = new THREE.BoxGeometry(railT * 0.9, railH * 0.7, railT * 0.9);
    for (const sx of [b.minX - pad * 0.5, b.maxX + pad * 0.5]) {
      const pip = new THREE.Mesh(pipGeo, ledCyanMat);
      pip.position.set(sx, baseY + bumperH + railH * 0.35, b.maxZ + pad * 0.4);
      tier1.add(pip);
    }

    decor.add(tier1);

    // --- Tier 2 Group: Gold-Accented Pro Dual-Trim + Dual Crown Beacons ---
    const tier2 = new THREE.Group();
    tier2.name = '__tier2GoldPro';

    const goldProMat = new THREE.MeshStandardMaterial({
      color: 0xf7c948,
      emissive: 0xb4690e,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.82,
    });
    const goldBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xffe47a,
      emissive: 0xffb703,
      emissiveIntensity: 1.9,
      roughness: 0.18,
    });

    const trimH = Math.min(0.068, h * 0.055);
    const trimT = railT * 0.95;
    const dualYPositions = [baseY + railH * 1.45, crownY];

    // Dual parallel gold trim bands around the machine (lower + upper dual-trim)
    for (const ty of dualYPositions) {
      const fTrim = new THREE.Mesh(
        new THREE.BoxGeometry(w + pad * 2.5, trimH, trimT),
        goldProMat
      );
      fTrim.position.set(cx, ty, b.maxZ + pad * 0.75);
      fTrim.castShadow = true;

      const bTrim = fTrim.clone();
      bTrim.position.z = b.minZ - pad * 0.75;

      const lTrim = new THREE.Mesh(
        new THREE.BoxGeometry(trimT, trimH, d + pad * 2.5),
        goldProMat
      );
      lTrim.position.set(b.minX - pad * 0.75, ty, cz);
      lTrim.castShadow = true;

      const rTrim = lTrim.clone();
      rTrim.position.x = b.maxX + pad * 0.75;

      tier2.add(fTrim, bTrim, lTrim, rTrim);
    }

    // 4 gold pro corner crown caps + twin glowing gold pro indicator beacons
    const capGeo = new THREE.BoxGeometry(railT * 1.55, trimH * 1.6, railT * 1.55);
    for (const sx of [b.minX - pad * 0.55, b.maxX + pad * 0.55]) {
      for (const sz of [b.minZ - pad * 0.55, b.maxZ + pad * 0.55]) {
        const cap = new THREE.Mesh(capGeo, goldProMat);
        cap.position.set(sx, crownY + trimH * 0.65, sz);
        cap.castShadow = true;
        tier2.add(cap);
      }
    }

    const beaconGeo = new THREE.CylinderGeometry(railT * 0.55, railT * 0.7, trimH * 1.7, 8);
    for (const bx of [cx - w * 0.28, cx + w * 0.28]) {
      const beacon = new THREE.Mesh(beaconGeo, goldBeaconMat);
      beacon.position.set(bx, crownY + trimH * 1.45, b.maxZ + pad * 0.4);
      tier2.add(beacon);
    }

    decor.add(tier2);
    group.add(decor);
  }

  decor.visible = true;
  const tier1Obj = decor.getObjectByName('__tier1SteelLed');
  const tier2Obj = decor.getObjectByName('__tier2GoldPro');
  if (tier1Obj) tier1Obj.visible = tier >= 1;
  if (tier2Obj) tier2Obj.visible = tier >= 2;
}

