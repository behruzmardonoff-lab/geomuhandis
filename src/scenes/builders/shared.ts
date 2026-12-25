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
