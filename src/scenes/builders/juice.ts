import * as THREE from 'three';

/* ---------- Day / Night profile tied to Smena progress ---------- */

export interface DayProfile {
  sunColor: THREE.Color;
  sunIntensity: number;
  ambientIntensity: number;
  hemiIntensity: number;
  sunPos: THREE.Vector3;
  dusk: number; // 0..1 how much warm window/oven glow to add
}

interface Key {
  t: number;
  sun: string;
  sunI: number;
  amb: number;
  hemi: number;
  pos: [number, number, number];
  dusk: number;
}

// morning → golden noon → amber sunset → soft well-lit dusk (never dark)
const KEYS: Key[] = [
  { t: 0.0, sun: '#ffe3b8', sunI: 1.5, amb: 0.46, hemi: 0.74, pos: [24, 20, 18], dusk: 0 },
  { t: 0.32, sun: '#fff4d6', sunI: 1.75, amb: 0.42, hemi: 0.76, pos: [16, 29, 20], dusk: 0 },
  { t: 0.68, sun: '#ffb26e', sunI: 1.5, amb: 0.56, hemi: 0.8, pos: [6, 17, 24], dusk: 0.45 },
  { t: 1.0, sun: '#d2bfe0', sunI: 1.2, amb: 0.8, hemi: 0.95, pos: [-6, 14, 22], dusk: 1 },
];

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

export function sampleDayProfile(frac: number, out: DayProfile): DayProfile {
  const f = Math.min(1, Math.max(0, frac));
  let i = 0;
  while (i < KEYS.length - 2 && f > KEYS[i + 1].t) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = Math.min(1, Math.max(0, (f - a.t) / (b.t - a.t)));
  const s = k * k * (3 - 2 * k);
  tmpA.set(a.sun);
  tmpB.set(b.sun);
  out.sunColor.copy(tmpA).lerp(tmpB, s);
  out.sunIntensity = a.sunI + (b.sunI - a.sunI) * s;
  out.ambientIntensity = a.amb + (b.amb - a.amb) * s;
  out.hemiIntensity = a.hemi + (b.hemi - a.hemi) * s;
  out.sunPos.set(
    a.pos[0] + (b.pos[0] - a.pos[0]) * s,
    a.pos[1] + (b.pos[1] - a.pos[1]) * s,
    a.pos[2] + (b.pos[2] - a.pos[2]) * s
  );
  out.dusk = a.dusk + (b.dusk - a.dusk) * s;
  return out;
}

export function createDayProfile(): DayProfile {
  return {
    sunColor: new THREE.Color(),
    sunIntensity: 1.6,
    ambientIntensity: 0.45,
    hemiIntensity: 0.75,
    sunPos: new THREE.Vector3(),
    dusk: 0,
  };
}

export interface DayNightRig {
  update: (dt: number, shiftFrac: number, tint?: THREE.Color) => void;
}

/**
 * Smoothly (damped) drives sun/ambient/hemi lights and warm emissive glow
 * (ovens, lamps, windows) from shift progress. Never goes dark.
 */
export function createDayNightRig(
  scene: THREE.Scene,
  sun: THREE.DirectionalLight,
  ambient: THREE.AmbientLight,
  hemi: THREE.HemisphereLight,
  posScale = 1
): DayNightRig {
  const target = createDayProfile();
  const cur = createDayProfile();
  let initialised = false;
  let appliedDusk = -1;

  // Warm emissive materials (ovens/lamps) + sky-blue window glass
  const warm: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  const windows: THREE.MeshStandardMaterial[] = [];
  const seen = new Set<THREE.Material>();
  const sky = new THREE.Color('#7ec4ef');
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial)) return;
      seen.add(m);
      const e = m.emissive;
      if (m.emissiveIntensity > 0.2 && e.r > e.g && e.g >= e.b * 0.9) {
        warm.push({ m, base: m.emissiveIntensity });
      } else if (m.emissiveIntensity === 0 || e.getHex() === 0) {
        if (Math.abs(m.color.r - sky.r) + Math.abs(m.color.g - sky.g) + Math.abs(m.color.b - sky.b) < 0.12) {
          windows.push(m);
        }
      }
    });
  });
  const glow = new THREE.Color('#ffc766');

  return {
    update(dt, shiftFrac, tint) {
      sampleDayProfile(shiftFrac, target);
      const k = initialised ? Math.min(1, dt * 1.8) : 1;
      initialised = true;
      cur.sunColor.lerp(target.sunColor, k);
      cur.sunIntensity += (target.sunIntensity - cur.sunIntensity) * k;
      cur.ambientIntensity += (target.ambientIntensity - cur.ambientIntensity) * k;
      cur.hemiIntensity += (target.hemiIntensity - cur.hemiIntensity) * k;
      cur.sunPos.lerp(target.sunPos, k);
      cur.dusk += (target.dusk - cur.dusk) * k;

      sun.color.copy(cur.sunColor);
      if (tint) sun.color.multiply(tint);
      sun.intensity = cur.sunIntensity;
      ambient.intensity = cur.ambientIntensity;
      hemi.intensity = cur.hemiIntensity;
      sun.position.copy(cur.sunPos).multiplyScalar(posScale);
      if (Math.abs(cur.dusk - appliedDusk) > 0.004) {
        appliedDusk = cur.dusk;
        const mult = 1 + cur.dusk * 0.9;
        warm.forEach((w) => (w.m.emissiveIntensity = w.base * mult));
        windows.forEach((w) => {
          w.emissive.copy(glow);
          w.emissiveIntensity = cur.dusk * 0.6;
        });
      }
    },
  };
}

/* ---------- Sparkle burst (gold / emerald) ---------- */

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
}

export interface BurstSystem {
  burst: (pos: THREE.Vector3, count?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createBurstSystem(scene: THREE.Scene): BurstSystem {
  const geo = new THREE.OctahedronGeometry(0.07, 0);
  const mats = [
    new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true }),
    new THREE.MeshBasicMaterial({ color: 0x2ee59d, transparent: true }),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true }),
  ];
  const live: Spark[] = [];
  const pool: Spark[] = [];
  return {
    burst(pos, count = 16) {
      for (let i = 0; i < count; i++) {
        let sp = pool.pop();
        if (!sp) {
          const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
          mesh.frustumCulled = false;
          sp = { mesh, vel: new THREE.Vector3(), life: 0, max: 1 };
        }
        sp.mesh.material = mats[i % mats.length];
        sp.mesh.position.copy(pos);
        const a = Math.random() * Math.PI * 2;
        const sp2 = 1.2 + Math.random() * 1.8;
        sp.vel.set(Math.cos(a) * sp2, 2.2 + Math.random() * 2.2, Math.sin(a) * sp2);
        sp.max = 0.55 + Math.random() * 0.35;
        sp.life = sp.max;
        sp.mesh.scale.setScalar(1);
        scene.add(sp.mesh);
        live.push(sp);
      }
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const sp = live[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          live.splice(i, 1);
          pool.push(sp);
          continue;
        }
        sp.vel.y -= 7 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.y += dt * 8;
        sp.mesh.rotation.x += dt * 6;
        const t = sp.life / sp.max;
        sp.mesh.scale.setScalar(Math.max(0.05, t));
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, t * 1.6);
      }
    },
    dispose() {
      live.forEach((s) => scene.remove(s.mesh));
      live.length = 0;
      geo.dispose();
      mats.forEach((m) => m.dispose());
    },
  };
}

/* ---------- Elastic bounce ---------- */

export interface BounceEntry {
  group: THREE.Object3D;
  baseScale: number;
  t: number;
}

/** Damped-spring scale overshoot: 1 + A·e^(-5t)·sin(…) */
export function elasticScale(t: number): number {
  if (t >= 1.1) return 1;
  return 1 + 0.2 * Math.exp(-4.6 * t) * Math.sin(t * 21);
}

/* ---------- Micro icon bubbles ---------- */

export type MicroIcon = '⚡' | '🔧' | '💎' | '✓';

interface IconBubble {
  sprite: THREE.Sprite;
  life: number;
  max: number;
  baseY: number;
}

export interface MicroIconSystem {
  spawn: (icon: MicroIcon, pos: THREE.Vector3) => void;
  count: () => number;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createMicroIconSystem(scene: THREE.Scene): MicroIconSystem {
  const icons: MicroIcon[] = ['⚡', '🔧', '💎', '✓'];
  const bg: Record<MicroIcon, string> = {
    '⚡': '#f5b82e',
    '🔧': '#e86a24',
    '💎': '#4aa8e8',
    '✓': '#2e8b57',
  };
  const mats = {} as Record<MicroIcon, THREE.SpriteMaterial>;
  const texs: THREE.CanvasTexture[] = [];
  icons.forEach((ic) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = 'rgba(30, 24, 16, 0.82)';
      g.beginPath();
      g.arc(32, 32, 29, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = bg[ic];
      g.lineWidth = 3.5;
      g.stroke();
      g.font = ic === '✓' ? 'bold 34px sans-serif' : '32px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = ic === '✓' ? '#5ff0a0' : '#fff';
      g.fillText(ic, 32, 35);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    texs.push(tex);
    mats[ic] = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  });
  const live: IconBubble[] = [];
  return {
    spawn(icon, pos) {
      if (live.length >= 3) return;
      const sprite = new THREE.Sprite(mats[icon].clone());
      sprite.material.map = mats[icon].map;
      sprite.scale.setScalar(0.01);
      sprite.position.copy(pos);
      sprite.renderOrder = 20;
      scene.add(sprite);
      live.push({ sprite, life: 2.1, max: 2.1, baseY: pos.y });
    },
    count: () => live.length,
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        b.life -= dt;
        if (b.life <= 0) {
          scene.remove(b.sprite);
          b.sprite.material.dispose();
          live.splice(i, 1);
          continue;
        }
        const p = 1 - b.life / b.max;
        const pop = p < 0.15 ? p / 0.15 : 1;
        const s = 0.42 * (pop < 1 ? 1.2 * pop : 1);
        b.sprite.scale.setScalar(s);
        b.sprite.position.y = b.baseY + p * 0.55;
        b.sprite.material.opacity = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
      }
    },
    dispose() {
      live.forEach((b) => {
        scene.remove(b.sprite);
        b.sprite.material.dispose();
      });
      live.length = 0;
      icons.forEach((ic) => mats[ic].dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
