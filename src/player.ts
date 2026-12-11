import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  HAIR_COLORS,
  HAIR_LIGHT_COLORS,
  OUTFIT_COLORS,
  OUTFIT_TRIM_COLORS,
  SKIN_COLORS,
  STATION_ANGLES,
  resolveCustomization,
  type PlayerCustomization,
} from './player-options.ts';

export type { PlayerCustomization } from './player-options.ts';

export type PlayerMood = 'idle' | 'busy' | 'win' | 'down' | 'coffee';

export interface PlayerTelemetry {
  rps: number;
  succ: number;
  latMs: number;
  running: boolean;
  won: boolean;
  lookX?: number;
  lookY?: number;
}

export interface PlayerRig {
  update: (timeSec: number, mood: PlayerMood, telemetry?: PlayerTelemetry) => void;
  setCustomization: (options: Partial<PlayerCustomization>) => void;
}

interface ArmRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  hand: THREE.Group;
}

function createCodeChestTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(244, 249, 244, 0.94)';
  ctx.font = '700 118px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('</>', 256, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createFabricBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 18 : -16) + ((x * 7 + y * 13) % 9) - 4;
      const v = Math.max(0, Math.min(255, 128 + weave));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createIrisTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, '#5c3822');
  grad.addColorStop(0.55, '#3b2213');
  grad.addColorStop(0.88, '#23130b');
  grad.addColorStop(1, '#120a06');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStubbleMask(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 180, 20, 128, 180, 96);
  grad.addColorStop(0, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(24, 120, 208, 124);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  for (let i = 0; i < 480; i++) {
    const x = 44 + ((i * 53) % 168);
    const y = 138 + ((i * 37) % 90);
    ctx.fillRect(x, y, 2, 2);
  }
  return new THREE.CanvasTexture(canvas);
}

function createCheekBlushMask(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  for (const cx of [74, 182]) {
    const g = ctx.createRadialGradient(cx, 146, 4, cx, 146, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 40, 110, 80, 80);
  }
  return new THREE.CanvasTexture(canvas);
}

function drawDynamicScreen(
  canvas: HTMLCanvasElement,
  timeSec: number,
  mood: PlayerMood,
  telemetry: PlayerTelemetry,
  isLaptop: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#070c17';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, isLaptop ? 64 : 112, h);

  const statusColor =
    mood === 'down'
      ? '#fb7185'
      : mood === 'win'
        ? '#34d399'
        : mood === 'busy'
          ? '#fbbf24'
          : '#38bdf8';

  ctx.fillStyle = '#131f38';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = statusColor;
  ctx.fillRect(0, 0, w, 4);

  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  const stateLabel =
    mood === 'win'
      ? 'DEPLOYED · 200 OK'
      : mood === 'down'
        ? 'ALERT · 503 OVERLOAD'
        : mood === 'coffee'
          ? 'STANDBY · COFFEE BREAK'
          : telemetry.running
            ? 'LIVE TELEMETRY'
            : 'ARCHITECTURE IDLE';
  ctx.fillStyle = statusColor;
  ctx.fillText(stateLabel, isLaptop ? 14 : 20, 24);

  const x0 = isLaptop ? 82 : 136;
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(
    `RPS ${Math.round(telemetry.rps).toLocaleString('en-US')}   OK ${Math.round(telemetry.succ * 100)}%   p95 ${Math.round(telemetry.latMs)}ms`,
    x0,
    66
  );

  const colors = ['#34d399', '#a78bfa', '#7dd3fc', '#fbbf24', '#f472b6', '#34d399'];
  const pulse = Math.floor(timeSec * (mood === 'busy' ? 6 : 2));
  for (let i = 0; i < 6; i++) {
    const y = 96 + i * 36;
    const widthBase = ((i * 73 + pulse * 19) % 180) + 120;
    ctx.fillStyle = i === 4 && mood === 'down' ? '#fb7185' : colors[i % colors.length];
    ctx.fillRect(x0, y, Math.min(w - x0 - 28, widthBase), 10);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.fillRect(x0 + 18, y + 15, Math.min(w - x0 - 46, widthBase * 0.65), 6);
  }

  if (Math.floor(timeSec * 2) % 2 === 0) {
    ctx.fillStyle = statusColor;
    ctx.fillRect(x0, h - 42, 12, 18);
  }

  ctx.fillStyle = '#38bdf8';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(14, 54 + i * 32, isLaptop ? 36 : 72, 7);
  }
}

export function createPlayer(scene: THREE.Scene, isMobile: boolean): PlayerRig {
  const fabricBump = createFabricBumpTexture();
  const irisTex = createIrisTexture();

  const mats = {
    shirt: new THREE.MeshPhysicalMaterial({
      color: OUTFIT_COLORS.olive,
      roughness: 0.78,
      metalness: 0,
      bumpMap: fabricBump,
      bumpScale: 0.008,
      sheen: 0.85,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(0xdbe7d5),
      envMapIntensity: 0.45,
    }),
    shirtTrim: new THREE.MeshPhysicalMaterial({
      color: OUTFIT_TRIM_COLORS.olive,
      roughness: 0.74,
      bumpMap: fabricBump,
      bumpScale: 0.006,
      sheen: 0.7,
      envMapIntensity: 0.45,
    }),
    skin: new THREE.MeshPhysicalMaterial({
      color: SKIN_COLORS.warm,
      roughness: 0.48,
      metalness: 0,
      sheen: 0.6,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffaa88),
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.42,
    }),
    blush: new THREE.MeshBasicMaterial({
      color: 0xf47264,
      alphaMap: createCheekBlushMask(),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    stubble: new THREE.MeshStandardMaterial({
      color: HAIR_COLORS.brown,
      alphaMap: createStubbleMask(),
      transparent: true,
      opacity: 0.44,
      roughness: 0.9,
      depthWrite: false,
    }),
    hair: new THREE.MeshPhysicalMaterial({
      color: HAIR_COLORS.brown,
      roughness: 0.66,
      sheen: 0.75,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0x9b7b66),
      envMapIntensity: 0.65,
    }),
    hairLight: new THREE.MeshPhysicalMaterial({
      color: HAIR_LIGHT_COLORS.brown,
      roughness: 0.62,
      sheen: 0.8,
      sheenRoughness: 0.4,
      envMapIntensity: 0.7,
    }),
    cap: new THREE.MeshPhysicalMaterial({
      color: 0x574437,
      roughness: 0.82,
      bumpMap: fabricBump,
      bumpScale: 0.009,
      sheen: 0.65,
      sheenRoughness: 0.7,
      envMapIntensity: 0.45,
    }),
    capTrim: new THREE.MeshPhysicalMaterial({
      color: 0x3b2d24,
      roughness: 0.78,
      bumpMap: fabricBump,
      bumpScale: 0.008,
      envMapIntensity: 0.45,
    }),
    headset: new THREE.MeshPhysicalMaterial({
      color: 0x1e2430,
      roughness: 0.34,
      metalness: 0.35,
      clearcoat: 0.35,
      envMapIntensity: 0.95,
    }),
    headsetSilver: new THREE.MeshPhysicalMaterial({
      color: 0x9aa3b2,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.3,
      envMapIntensity: 1.3,
    }),
    glasses: new THREE.MeshPhysicalMaterial({
      color: 0x1f2937,
      roughness: 0.24,
      metalness: 0.8,
      envMapIntensity: 1.15,
    }),
    pants: new THREE.MeshPhysicalMaterial({
      color: 0x1d314a,
      roughness: 0.82,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      sheen: 0.5,
      envMapIntensity: 0.4,
    }),
    pantsCuff: new THREE.MeshPhysicalMaterial({
      color: 0x2b4668,
      roughness: 0.8,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      envMapIntensity: 0.42,
    }),
    shoes: new THREE.MeshPhysicalMaterial({
      color: 0x4b5563,
      roughness: 0.7,
      bumpMap: fabricBump,
      bumpScale: 0.008,
      envMapIntensity: 0.5,
    }),
    shoeSole: new THREE.MeshPhysicalMaterial({
      color: 0xe5e7eb,
      roughness: 0.52,
      clearcoat: 0.12,
      envMapIntensity: 0.65,
    }),
    lace: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    watch: new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.24,
      metalness: 0.65,
      clearcoat: 0.5,
      envMapIntensity: 1.1,
    }),
    watchFace: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
    }),
    chair: new THREE.MeshPhysicalMaterial({
      color: 0x161d28,
      roughness: 0.62,
      sheen: 0.4,
      envMapIntensity: 0.6,
    }),
    chairTrim: new THREE.MeshPhysicalMaterial({
      color: 0x2d3748,
      roughness: 0.38,
      metalness: 0.5,
      envMapIntensity: 0.9,
    }),
    desk: new THREE.MeshPhysicalMaterial({
      color: 0x161f29,
      roughness: 0.42,
      metalness: 0.25,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.85,
    }),
    deskLeg: new THREE.MeshPhysicalMaterial({
      color: 0x232d3b,
      roughness: 0.34,
      metalness: 0.65,
      envMapIntensity: 1.05,
    }),
    underglow: new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.3,
    }),
    keyboard: new THREE.MeshPhysicalMaterial({
      color: 0x1b2534,
      roughness: 0.36,
      metalness: 0.3,
      clearcoat: 0.2,
      envMapIntensity: 0.85,
    }),
    key: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.46,
      emissive: 0x0e3b4d,
      emissiveIntensity: 0.65,
    }),
    laptop: new THREE.MeshPhysicalMaterial({
      color: 0xb0b8c5,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.35,
    }),
    laptopLogo: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.6 }),
    monitorFrame: new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.34,
      metalness: 0.45,
      clearcoat: 0.2,
      envMapIntensity: 0.9,
    }),
    lamp: new THREE.MeshPhysicalMaterial({
      color: 0x2a3342,
      roughness: 0.3,
      metalness: 0.65,
      envMapIntensity: 1.05,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffd27a,
      emissiveIntensity: 2.4,
    }),
    lampBeam: new THREE.MeshBasicMaterial({
      color: 0xffd78c,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    mug: new THREE.MeshPhysicalMaterial({
      color: 0xdfd8cb,
      roughness: 0.32,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.9,
    }),
    coffee: new THREE.MeshPhysicalMaterial({
      color: 0x3b2314,
      roughness: 0.15,
      clearcoat: 0.85,
      envMapIntensity: 0.9,
    }),
    steam: new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    sclera: new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.15,
      clearcoat: 0.8,
      envMapIntensity: 0.9,
    }),
    iris: new THREE.MeshBasicMaterial({ map: irisTex }),
    pupil: new THREE.MeshBasicMaterial({ color: 0x0b0908 }),
    cornea: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    smile: new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    mouthDark: new THREE.MeshBasicMaterial({ color: 0x5c2e26 }),
    sweat: new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0 }),
  };

  const monitorCanvas = document.createElement('canvas');
  monitorCanvas.width = 640;
  monitorCanvas.height = 360;
  const monitorTex = new THREE.CanvasTexture(monitorCanvas);
  monitorTex.colorSpace = THREE.SRGBColorSpace;
  const monitorMat = new THREE.MeshStandardMaterial({
    map: monitorTex,
    emissiveMap: monitorTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.88,
    roughness: 0.18,
  });

  const laptopCanvas = document.createElement('canvas');
  laptopCanvas.width = 480;
  laptopCanvas.height = 300;
  const laptopTex = new THREE.CanvasTexture(laptopCanvas);
  laptopTex.colorSpace = THREE.SRGBColorSpace;
  const laptopScreenMat = new THREE.MeshStandardMaterial({
    map: laptopTex,
    emissiveMap: laptopTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  const station = new THREE.Group();
  station.position.set(0, -3.95, 4.45);
  station.rotation.y = STATION_ANGLES.right45;
  station.scale.setScalar(0.86);
  scene.add(station);

  const sphereGeo = new THREE.SphereGeometry(1, 32, 24);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    parent: THREE.Object3D = station
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.castShadow = !isMobile;
    parent.add(mesh);
    return mesh;
  };

  const addSegment = (
    parent: THREE.Object3D,
    start: THREE.Vector3,
    end: THREE.Vector3,
    radius: number,
    material: THREE.Material
  ): THREE.Mesh => {
    const direction = new THREE.Vector3().subVectors(end, start);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.78, radius, direction.length(), 16),
      material
    );
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    mesh.castShadow = !isMobile;
    parent.add(mesh);
    return mesh;
  };

  // ---- Ergonomic High-Back Chair (RoundedBoxGeometry) ---------------------
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.35);
  station.add(chair);

  addPart(new RoundedBoxGeometry(1.12, 0.15, 1.04, 3, 0.05), mats.chair, [0, 0.98, 0.08], [1, 1, 1], chair);
  addPart(new RoundedBoxGeometry(0.96, 1.38, 0.15, 4, 0.06), mats.chair, [0, 1.84, -0.45], [1, 1, 1], chair);
  addPart(new RoundedBoxGeometry(0.68, 0.18, 0.12, 3, 0.05), mats.chairTrim, [0, 1.48, -0.36], [1, 1, 1], chair);
  addPart(new RoundedBoxGeometry(0.64, 0.32, 0.14, 3, 0.05), mats.chairTrim, [0, 2.68, -0.41], [1, 1, 1], chair);
  addPart(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 14), mats.chairTrim, [0, 0.5, 0], [1, 1, 1], chair);
  for (const sx of [-0.56, 0.56]) {
    addPart(new RoundedBoxGeometry(0.1, 0.06, 0.46, 2, 0.02), mats.chairTrim, [sx, 1.42, 0.04], [1, 1, 1], chair);
    addPart(new RoundedBoxGeometry(0.07, 0.4, 0.07, 2, 0.02), mats.chairTrim, [sx, 1.2, -0.08], [1, 1, 1], chair);
  }
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const spoke = addPart(
      new RoundedBoxGeometry(0.1, 0.065, 0.55, 2, 0.02),
      mats.chairTrim,
      [Math.sin(ang) * 0.28, 0.08, Math.cos(ang) * 0.28],
      [1, 1, 1],
      chair
    );
    spoke.rotation.y = ang;
    addPart(sphereGeo, mats.chair, [Math.sin(ang) * 0.52, 0.04, Math.cos(ang) * 0.52], [0.048, 0.048, 0.048], chair);
  }

  // ---- Sculpted Developer Character --------------------------------------
  const bodyRoot = new THREE.Group();
  bodyRoot.position.set(0, 1.86, -0.25);
  station.add(bodyRoot);

  // LatheGeometry sculpted T-shirt silhouette with natural shoulder taper and hem
  const shirtProfile = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.45, -0.58),
    new THREE.Vector2(0.47, -0.42),
    new THREE.Vector2(0.44, -0.1),
    new THREE.Vector2(0.49, 0.28),
    new THREE.Vector2(0.52, 0.5),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.16, 0.65),
  ];
  const torsoGeo = new THREE.LatheGeometry(shirtProfile, 32);
  const torso = addPart(torsoGeo, mats.shirt, [0, 0.02, 0], [1.02, 1, 0.68], bodyRoot);
  addPart(new THREE.CylinderGeometry(0.115, 0.132, 0.34, 18), mats.skin, [0, 0.72, 0], [1, 1, 1], bodyRoot);
  addPart(new THREE.TorusGeometry(0.175, 0.036, 12, 24), mats.shirtTrim, [0, 0.62, 0.02], [1, 0.66, 1], bodyRoot);

  const chestLogoMat = new THREE.MeshBasicMaterial({
    map: createCodeChestTexture(),
    transparent: true,
  });
  addPart(new THREE.PlaneGeometry(0.48, 0.24), chestLogoMat, [0, 0.14, 0.342], [1, 1, 1], bodyRoot);

  // Cuffed dark jeans + rounded sneakers with white soles & crossed laces
  for (const side of [-1, 1] as const) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.22, -0.54, 0.05);
    bodyRoot.add(leg);
    addSegment(leg, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.24, 0.58), 0.15, mats.pants);
    addSegment(leg, new THREE.Vector3(0, -0.24, 0.58), new THREE.Vector3(0, -1.13, 0.58), 0.125, mats.pants);
    addPart(new THREE.TorusGeometry(0.128, 0.032, 10, 20), mats.pantsCuff, [0, -1.08, 0.58], [1, 1, 1], leg).rotation.x = Math.PI / 2;
    addPart(new RoundedBoxGeometry(0.28, 0.14, 0.44, 3, 0.045), mats.shoes, [0, -1.2, 0.69], [1, 1, 1], leg);
    addPart(sphereGeo, mats.shoes, [0, -1.18, 0.87], [0.14, 0.075, 0.11], leg);
    addPart(new RoundedBoxGeometry(0.3, 0.055, 0.48, 2, 0.02), mats.shoeSole, [0, -1.28, 0.7], [1, 1, 1], leg);
    for (let l = 0; l < 3; l++) {
      addPart(new THREE.BoxGeometry(0.14, 0.014, 0.024), mats.lace, [0, -1.125, 0.64 + l * 0.055], [1, 1, 1], leg);
    }
  }

  // Head + Pixar-style sculpted face + cornea catchlights + eyelids
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.02);
  bodyRoot.add(head);

  addPart(sphereGeo, mats.skin, [0, 0, 0], [0.278, 0.328, 0.268], head);
  addPart(sphereGeo, mats.blush, [0, -0.02, 0.02], [0.281, 0.329, 0.27], head);
  const stubbleLayer = addPart(sphereGeo, mats.stubble, [0, -0.02, 0.015], [0.282, 0.33, 0.272], head);
  addPart(sphereGeo, mats.skin, [-0.275, -0.02, -0.01], [0.055, 0.085, 0.055], head);
  addPart(sphereGeo, mats.skin, [0.275, -0.02, -0.01], [0.055, 0.085, 0.055], head);
  addPart(sphereGeo, mats.skin, [0, -0.035, 0.265], [0.05, 0.054, 0.065], head);

  const brows: THREE.Mesh[] = [];
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    addPart(sphereGeo, mats.sclera, [side * 0.095, 0.035, 0.226], [0.052, 0.058, 0.024], head);
    addPart(sphereGeo, mats.iris, [side * 0.095, 0.035, 0.244], [0.032, 0.036, 0.014], head);
    addPart(sphereGeo, mats.pupil, [side * 0.095, 0.035, 0.254], [0.015, 0.017, 0.01], head);
    addPart(sphereGeo, mats.cornea, [side * 0.095, 0.035, 0.238], [0.053, 0.059, 0.026], head);
    addPart(sphereGeo, mats.glint, [side * 0.095 + 0.012, 0.048, 0.261], [0.008, 0.008, 0.005], head);

    // Animated blink eyelid dome
    const lid = addPart(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.skin,
      [side * 0.095, 0.035, 0.228],
      [0.054, 0.06, 0.034],
      head
    );
    lid.rotation.x = -Math.PI * 0.55;
    eyelids.push(lid);

    // Arched TubeGeometry eyebrow
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.045, 0.105, 0.236),
      new THREE.Vector3(side * 0.095, 0.122, 0.242),
      new THREE.Vector3(side * 0.145, 0.105, 0.228),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 10, 0.012, 8, false), mats.hair);
    head.add(brow);
    brows.push(brow);
  }

  const smileGroup = new THREE.Group();
  smileGroup.position.set(0, -0.125, 0.236);
  head.add(smileGroup);
  const smileArc = addPart(
    new THREE.TorusGeometry(0.072, 0.015, 10, 18, Math.PI),
    mats.smile,
    [0, 0, 0],
    [1, 1, 1],
    smileGroup
  );
  smileArc.rotation.x = Math.PI;
  addPart(new THREE.BoxGeometry(0.11, 0.012, 0.012), mats.mouthDark, [0, 0.005, -0.004], [1, 1, 1], smileGroup);

  const glassesGroup = new THREE.Group();
  head.add(glassesGroup);
  for (const side of [-1, 1] as const) {
    addPart(new THREE.TorusGeometry(0.068, 0.008, 10, 24), mats.glasses, [side * 0.095, 0.035, 0.268], [1, 1, 1], glassesGroup);
  }
  addPart(new THREE.BoxGeometry(0.056, 0.01, 0.01), mats.glasses, [0, 0.038, 0.268], [1, 1, 1], glassesGroup);

  // Sculpted Baseball Cap + Wavy Hair Strands
  const capGroup = new THREE.Group();
  head.add(capGroup);
  addPart(
    new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.cap,
    [0, 0.062, -0.01],
    [0.298, 0.312, 0.298],
    capGroup
  );
  addPart(sphereGeo, mats.capTrim, [0, 0.368, -0.01], [0.032, 0.02, 0.032], capGroup);
  const brim = addPart(
    new THREE.CylinderGeometry(0.28, 0.305, 0.034, 24, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    mats.capTrim,
    [0, 0.135, 0.185],
    [1, 1, 0.9],
    capGroup
  );
  brim.rotation.x = 0.08;
  for (const [x, y, z, s] of [
    [-0.1, 0.15, 0.215, 0.065],
    [0.08, 0.14, 0.225, 0.062],
    [-0.225, 0.04, 0.06, 0.075],
    [0.225, 0.04, 0.06, 0.075],
    [0, 0.02, -0.255, 0.125],
  ] as const) {
    addPart(sphereGeo, mats.hair, [x, y, z], [s, s, s], capGroup);
  }

  const shortHair = new THREE.Group();
  head.add(shortHair);
  addPart(
    new THREE.SphereGeometry(1, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.hair,
    [0, 0.055, -0.005],
    [0.298, 0.33, 0.292],
    shortHair
  );
  addPart(sphereGeo, mats.hairLight, [-0.07, 0.23, 0.145], [0.145, 0.095, 0.12], shortHair);
  addPart(sphereGeo, mats.hair, [-0.21, 0.04, 0.02], [0.085, 0.16, 0.12], shortHair);
  addPart(sphereGeo, mats.hair, [0.21, 0.04, 0.02], [0.085, 0.16, 0.12], shortHair);

  const curlyHair = new THREE.Group();
  head.add(curlyHair);
  for (const [x, y, z, scale] of [
    [-0.17, 0.18, 0.06, 0.115],
    [-0.07, 0.26, 0.08, 0.125],
    [0.05, 0.27, 0.07, 0.125],
    [0.16, 0.2, 0.06, 0.115],
    [-0.23, 0.08, 0.02, 0.1],
    [0.23, 0.08, 0.02, 0.1],
    [0, 0.16, -0.18, 0.15],
  ] as const) {
    addPart(sphereGeo, mats.hair, [x, y, z], [scale, scale, scale], curlyHair);
  }

  const longHair = new THREE.Group();
  head.add(longHair);
  addPart(
    new THREE.SphereGeometry(1, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.hair,
    [0, 0.055, -0.005],
    [0.298, 0.32, 0.292],
    longHair
  );
  addPart(sphereGeo, mats.hair, [-0.24, -0.08, -0.02], [0.12, 0.35, 0.14], longHair);
  addPart(sphereGeo, mats.hair, [0.24, -0.08, -0.02], [0.12, 0.35, 0.14], longHair);
  addPart(sphereGeo, mats.hair, [0, -0.15, -0.16], [0.24, 0.28, 0.14], longHair);

  // Over-Ear Studio Headset + Curved TubeGeometry Boom Mic
  const headsetGroup = new THREE.Group();
  head.add(headsetGroup);
  addPart(new THREE.TorusGeometry(0.328, 0.028, 12, 28, Math.PI), mats.headset, [0, 0.08, -0.01], [1, 1.15, 1], headsetGroup);
  for (const side of [-1, 1] as const) {
    const cup = addPart(new THREE.CylinderGeometry(0.112, 0.112, 0.078, 22), mats.headset, [side * 0.325, -0.01, 0], [1, 1, 1], headsetGroup);
    cup.rotation.z = Math.PI / 2;
    const ring = addPart(new THREE.CylinderGeometry(0.082, 0.082, 0.088, 20), mats.headsetSilver, [side * 0.334, -0.01, 0], [1, 1, 1], headsetGroup);
    ring.rotation.z = Math.PI / 2;
  }
  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, -0.04, 0.03),
    new THREE.Vector3(0.28, -0.11, 0.16),
    new THREE.Vector3(0.15, -0.135, 0.23),
  ]);
  headsetGroup.add(new THREE.Mesh(new THREE.TubeGeometry(micCurve, 14, 0.011, 8, false), mats.headsetSilver));
  addPart(sphereGeo, mats.headset, [0.15, -0.135, 0.235], [0.024, 0.02, 0.026], headsetGroup);

  const sweatDrop = addPart(sphereGeo, mats.sweat, [-0.34, 0.18, 0.08], [0.035, 0.055, 0.035], head);

  // Sculpted Arms + Sleeves + Smartwatch + Held Coffee Mug
  const upperArmGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.36, 16);
  upperArmGeo.translate(0, -0.18, 0);
  const forearmGeo = new THREE.CylinderGeometry(0.082, 0.068, 0.38, 16);
  forearmGeo.translate(0, -0.19, 0);

  const makeArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.46, 0.44, 0.02);
    bodyRoot.add(shoulder);
    addPart(sphereGeo, mats.shirt, [0, 0, 0], [0.155, 0.145, 0.155], shoulder);
    const upper = new THREE.Mesh(upperArmGeo, mats.shirt);
    upper.castShadow = !isMobile;
    shoulder.add(upper);
    addPart(new THREE.TorusGeometry(0.098, 0.016, 8, 18), mats.shirtTrim, [0, -0.35, 0], [1, 1, 1], shoulder).rotation.x = Math.PI / 2;

    const elbow = new THREE.Group();
    elbow.position.y = -0.35;
    shoulder.add(elbow);
    const fore = new THREE.Mesh(forearmGeo, mats.skin);
    fore.castShadow = !isMobile;
    elbow.add(fore);

    const hand = new THREE.Group();
    hand.position.set(0, -0.39, 0.02);
    elbow.add(hand);
    addPart(sphereGeo, mats.skin, [0, 0, 0], [0.085, 0.06, 0.095], hand);

    if (side === 1) {
      addPart(new THREE.CylinderGeometry(0.082, 0.082, 0.065, 16), mats.watch, [0, -0.32, 0], [1, 1, 1], elbow);
      addPart(new RoundedBoxGeometry(0.068, 0.078, 0.036, 2, 0.01), mats.watchFace, [0, -0.32, 0.075], [1, 1, 1], elbow);
    }
    return { shoulder, elbow, hand };
  };

  const armL = makeArm(-1);
  const armR = makeArm(1);

  const handMug = new THREE.Group();
  handMug.position.set(0, -0.42, 0.12);
  handMug.visible = false;
  armL.elbow.add(handMug);
  addPart(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 18), mats.mug, [0, 0, 0], [1, 1, 1], handMug);
  addPart(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 18), mats.coffee, [0, 0.09, 0], [1, 1, 1], handMug);

  // ---- Standing Desk & Props (RoundedBoxGeometry + Glowing Underglow) -----
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 0.72);
  station.add(deskGroup);

  const deskTop = addPart(new RoundedBoxGeometry(4.4, 0.12, 1.55, 4, 0.035), mats.desk, [0, 1.5, 0], [1, 1, 1], deskGroup);
  deskTop.receiveShadow = !isMobile;
  addPart(new RoundedBoxGeometry(4.1, 0.035, 0.06, 2, 0.012), mats.underglow, [0, 1.42, 0.65], [1, 1, 1], deskGroup);

  for (const x of [-1.75, 1.75]) {
    addPart(new RoundedBoxGeometry(0.14, 1.44, 0.14, 2, 0.025), mats.deskLeg, [x, 0.72, 0], [1, 1, 1], deskGroup);
    addPart(new RoundedBoxGeometry(0.18, 0.07, 1.28, 2, 0.025), mats.deskLeg, [x, 0.035, 0], [1, 1, 1], deskGroup);
  }

  // Beveled Mechanical Keyboard + Mousepad + Mouse + Smartphone
  addPart(new RoundedBoxGeometry(1.14, 0.045, 0.36, 3, 0.016), mats.keyboard, [0, 1.58, -0.18], [1, 1, 1], deskGroup);
  for (let row = 0; row < 2; row++) {
    for (let key = 0; key < 7; key++) {
      addPart(new RoundedBoxGeometry(0.078, 0.018, 0.072, 2, 0.005), mats.key, [-0.39 + key * 0.13, 1.608, -0.24 + row * 0.1], [1, 1, 1], deskGroup);
    }
  }
  addPart(new RoundedBoxGeometry(0.46, 0.014, 0.42, 2, 0.006), mats.chair, [-0.88, 1.565, -0.14], [1, 1, 1], deskGroup);
  addPart(sphereGeo, mats.keyboard, [-0.88, 1.59, -0.14], [0.09, 0.04, 0.13], deskGroup);
  addPart(new RoundedBoxGeometry(0.16, 0.022, 0.3, 2, 0.01), mats.chairTrim, [-0.62, 1.57, 0.25], [1, 1, 1], deskGroup);

  // Open Silver Laptop (+X)
  const laptop = new THREE.Group();
  laptop.position.set(1.18, 1.565, -0.02);
  laptop.rotation.y = -0.35;
  deskGroup.add(laptop);
  addPart(new RoundedBoxGeometry(0.88, 0.036, 0.62, 3, 0.014), mats.laptop, [0, 0.018, 0], [1, 1, 1], laptop);
  const lid = new THREE.Group();
  lid.position.set(0, 0.035, 0.29);
  lid.rotation.x = -0.3;
  laptop.add(lid);
  addPart(new RoundedBoxGeometry(0.88, 0.56, 0.026, 3, 0.01), mats.laptop, [0, 0.28, 0], [1, 1, 1], lid);
  addPart(sphereGeo, mats.laptopLogo, [0, 0.28, 0.016], [0.045, 0.055, 0.008], lid);
  addPart(new THREE.PlaneGeometry(0.8, 0.48), laptopScreenMat, [0, 0.28, -0.015], [1, 1, 1], lid).rotation.y = Math.PI;

  // Widescreen Monitor (-X) with dynamic emissive code canvas
  const monitor = new THREE.Group();
  monitor.position.set(-1.48, 1.56, -0.24);
  monitor.rotation.y = 0.58;
  deskGroup.add(monitor);
  addPart(new RoundedBoxGeometry(0.14, 0.46, 0.14, 2, 0.025), mats.monitorFrame, [0, 0.23, 0], [1, 1, 1], monitor);
  addPart(new RoundedBoxGeometry(1.52, 0.92, 0.09, 3, 0.03), mats.monitorFrame, [0, 0.72, 0], [1, 1, 1], monitor);
  addPart(new THREE.PlaneGeometry(1.36, 0.78), monitorMat, [0, 0.72, 0.05], [1, 1, 1], monitor);

  // Articulated Lamp + Volumetric Warm Light Beam + Ceramic Mug + Rising Steam
  addPart(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 22), mats.lamp, [-1.72, 1.59, 0.32], [1, 1, 1], deskGroup);
  const lampNeckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.72, 1.62, 0.32),
    new THREE.Vector3(-1.68, 2.28, 0.36),
    new THREE.Vector3(-1.34, 2.64, 0.28),
  ]);
  deskGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lampNeckCurve, 18, 0.038, 10, false), mats.lamp));
  const shade = addPart(new THREE.ConeGeometry(0.2, 0.28, 24, 1, true), mats.lamp, [-1.28, 2.55, 0.26], [1, 1, 1], deskGroup);
  shade.rotation.z = -0.35;
  addPart(sphereGeo, mats.lampGlow, [-1.26, 2.45, 0.25], [0.075, 0.075, 0.075], deskGroup);
  const beam = addPart(new THREE.ConeGeometry(0.65, 1.1, 20, 1, true), mats.lampBeam, [-1.14, 2.02, 0.22], [1, 1, 1], deskGroup);
  beam.rotation.z = -0.25;

  if (!isMobile) {
    const deskGlow = new THREE.PointLight(0x22d3ee, 1.15, 5);
    deskGlow.position.set(0, 1.15, 0.55);
    deskGroup.add(deskGlow);

    const warmLamp = new THREE.PointLight(0xffd28a, 1.1, 4.5);
    warmLamp.position.set(-1.24, 2.3, 0.24);
    deskGroup.add(warmLamp);
  }

  const deskMug = new THREE.Group();
  deskMug.position.set(-1.32, 1.69, 0.42);
  deskGroup.add(deskMug);
  addPart(new THREE.CylinderGeometry(0.14, 0.125, 0.26, 20), mats.mug, [0, 0, 0], [1, 1, 1], deskMug);
  addPart(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 18), mats.coffee, [0, 0.115, 0], [1, 1, 1], deskMug);
  const mugHandle = addPart(new THREE.TorusGeometry(0.095, 0.025, 10, 18), mats.mug, [-0.13, 0, 0], [1, 1, 1], deskMug);
  mugHandle.rotation.y = Math.PI / 2;

  const steamWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    steamWisps.push(addPart(sphereGeo, mats.steam, [(i - 1) * 0.035, 0.22 + i * 0.06, 0], [0.035, 0.055, 0.035], deskMug));
  }

  let armPose = -0.88;
  let targetStationYaw = STATION_ANGLES.right45;
  let lastScreenRedraw = -1;
  let customization = resolveCustomization();

  const setCustomization = (options: Partial<PlayerCustomization>): void => {
    customization = resolveCustomization(options);
    mats.shirt.color.setHex(OUTFIT_COLORS[customization.outfit]);
    mats.shirtTrim.color.setHex(OUTFIT_TRIM_COLORS[customization.outfit]);
    mats.hair.color.setHex(HAIR_COLORS[customization.hairColor]);
    mats.hairLight.color.setHex(HAIR_LIGHT_COLORS[customization.hairColor]);
    mats.stubble.color.setHex(HAIR_COLORS[customization.hairColor]);
    mats.skin.color.setHex(SKIN_COLORS[customization.skinTone]);
    capGroup.visible = customization.hairStyle === 'cap';
    shortHair.visible = customization.hairStyle === 'short';
    curlyHair.visible = customization.hairStyle === 'curly';
    longHair.visible = customization.hairStyle === 'long';
    headsetGroup.visible = customization.headset === 'on';
    glassesGroup.visible = customization.glasses === 'round';
    stubbleLayer.visible = customization.beard === 'stubble';
    targetStationYaw = STATION_ANGLES[customization.angle];
  };

  setCustomization(customization);

  return {
    setCustomization,
    update(
      timeSec: number,
      mood: PlayerMood,
      telemetry: PlayerTelemetry = { rps: 0, succ: 1, latMs: 0, running: false, won: false, lookX: 0, lookY: 0 }
    ): void {
      const busy = mood === 'busy';
      const win = mood === 'win';
      const down = mood === 'down';
      const coffee = mood === 'coffee';

      station.rotation.y += (targetStationYaw - station.rotation.y) * 0.08;

      if (timeSec - lastScreenRedraw >= 0.2) {
        lastScreenRedraw = timeSec;
        drawDynamicScreen(monitorCanvas, timeSec, mood, telemetry, false);
        monitorTex.needsUpdate = true;
        drawDynamicScreen(laptopCanvas, timeSec, mood, telemetry, true);
        laptopTex.needsUpdate = true;
      }

      handMug.visible = coffee;
      deskMug.visible = !coffee;

      // Rising coffee steam wisps when mug is on desk
      if (!coffee) {
        for (let i = 0; i < steamWisps.length; i++) {
          const p = ((timeSec * 0.45 + i * 0.33) % 1);
          steamWisps[i].position.y = 0.16 + p * 0.28;
          steamWisps[i].position.x = Math.sin(timeSec * 2 + i) * 0.03;
          steamWisps[i].scale.setScalar(0.035 + p * 0.025);
        }
        mats.steam.opacity = 0.24;
      } else {
        mats.steam.opacity = 0;
      }

      const targetArm = win ? -2.45 : busy ? -1.02 : -0.88;
      const speed = busy ? 15 : down ? 8 : 3.2;
      const amp = busy ? 0.11 : down ? 0.05 : 0.03;

      armPose += (targetArm - armPose) * 0.08;
      armL.shoulder.rotation.x = coffee
        ? -1.25 + Math.sin(timeSec * 1.8) * 0.08
        : armPose + (win ? Math.sin(timeSec * 5) * 0.09 : Math.sin(timeSec * speed) * amp);
      armR.shoulder.rotation.x = coffee
        ? -0.35
        : armPose + (win ? Math.sin(timeSec * 5 + 1) * 0.09 : Math.sin(timeSec * speed + Math.PI) * amp);
      armL.elbow.rotation.x = coffee
        ? -1.28 + Math.sin(timeSec * 1.8) * 0.06
        : win
          ? -0.35
          : busy
            ? -0.45 + Math.sin(timeSec * 15) * 0.08
            : -0.52;
      armR.elbow.rotation.x = coffee
        ? -0.25
        : win
          ? -0.35
          : busy
            ? -0.45 + Math.sin(timeSec * 15 + Math.PI) * 0.08
            : -0.52;

      armL.hand.position.y = busy ? -0.39 + Math.sin(timeSec * 24) * 0.015 : -0.39;
      armR.hand.position.y = busy ? -0.39 + Math.cos(timeSec * 24) * 0.015 : -0.39;

      // Natural blinking every ~4s
      const blinkCycle = timeSec % 4.1;
      const blinking = blinkCycle > 3.92;
      const lidTilt = blinking ? -0.05 : -Math.PI * 0.55;
      for (const lid of eyelids) {
        lid.rotation.x += (lidTilt - lid.rotation.x) * 0.45;
      }

      // Expressive brows & smile
      brows[0].rotation.z = down ? -0.22 : win ? 0.14 : 0;
      brows[1].rotation.z = down ? 0.22 : win ? -0.14 : 0;
      smileGroup.scale.y = down ? -0.75 : win ? 1.25 : 1;

      // Subtle breathing + cursor gaze tracking
      const lookX = telemetry.lookX ?? 0;
      const lookY = telemetry.lookY ?? 0;
      bodyRoot.rotation.x += ((busy ? 0.08 : coffee ? -0.07 : 0) - bodyRoot.rotation.x) * 0.06;
      head.rotation.x += ((down ? 0.34 : coffee ? -0.08 : 0.04) + lookY * 0.14 - head.rotation.x) * 0.08;
      head.rotation.y += (Math.sin(timeSec * 0.55) * 0.07 + lookX * 0.28 - head.rotation.y) * 0.08;
      torso.scale.y = 1 + Math.sin(timeSec * 1.8) * 0.016;

      if (busy || down) {
        const dropPhase = (timeSec * 1.4) % 1;
        sweatDrop.position.y = 0.22 - dropPhase * 0.22;
        mats.sweat.opacity = Math.sin(dropPhase * Math.PI) * 0.85;
      } else {
        mats.sweat.opacity = 0;
      }
    },
  };
}
