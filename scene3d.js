/* ============================================================
   Viber 2027 · 3D sahne (Three.js, ES module)
   Odada arkadan görünen mühendis, önünde monitör:
   monitör ekranı canlı mimari dokusudur.

   Sahne yüklenemezse (WebGL yok / CDN kapalı) hiçbir şey bozulmaz:
   `has-3d` sınıfı eklenmediği için 2D yedek sahne görünür kalır.
   ============================================================ */

import * as THREE from "https://unpkg.com/three@0.165.0/build/three.module.js";

const canvas = document.getElementById("scene3d");
const bus = window.ViberBus;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const NODES = {
  users: { x: 9, y: 48, code: "USR", label: "Kullanıcılar", sub: "web + mobil" },
  cdn: { x: 27, y: 15, code: "CDN", label: "CDN", sub: "edge cache" },
  lb: { x: 30, y: 48, code: "LB", label: "Load Balancer", sub: "L7" },
  api: { x: 50, y: 48, code: "API", label: "API", sub: "1 pod" },
  redis: { x: 50, y: 13, code: "RDS", label: "Redis", sub: "cache" },
  kafka: { x: 70, y: 13, code: "KFK", label: "Kafka", sub: "kuyruk" },
  db: { x: 72, y: 48, code: "PG", label: "Postgres", sub: "primary" },
  replica: { x: 72, y: 76, code: "REP", label: "Read Replica", sub: "okuma" },
  shard: { x: 91, y: 48, code: "SHR", label: "Shard 2", sub: "bölünmüş" },
  autoscale: { x: 30, y: 76, code: "AS", label: "Autoscaler", sub: "yüke göre" }
};

/* ---------------- renderer ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05080f);
scene.fog = new THREE.Fog(0x05080f, 4.6, 11);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
const camBase = new THREE.Vector3(0, 2.42, 3.35);
const camLook = new THREE.Vector3(0, 1.22, -0.5);
camera.position.copy(camBase);
camera.lookAt(camLook);

/* ---------------- ışıklar ---------------- */
scene.add(new THREE.HemisphereLight(0x9ec9ff, 0x0a1220, 0.95));

const key = new THREE.DirectionalLight(0xbcd7ff, 2.4);
key.position.set(-1.6, 3.4, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 9;
key.shadow.camera.left = -2.6;
key.shadow.camera.right = 2.6;
key.shadow.camera.top = 2.6;
key.shadow.camera.bottom = -2.6;
key.shadow.bias = -0.0012;
scene.add(key);

const rim = new THREE.PointLight(0x8b5cf6, 6, 7, 2);
rim.position.set(2.1, 2.1, 0.9);
scene.add(rim);

// monitörün odaya vuran soğuk ışığı
const screenGlow = new THREE.PointLight(0x38bdf8, 5.5, 3.4, 2);
screenGlow.position.set(0, 1.32, 0.28);
scene.add(screenGlow);

const fill = new THREE.PointLight(0x4f7fff, 2.2, 6, 2);
fill.position.set(-2.0, 1.7, 2.1);
scene.add(fill);

// sıcak kontur: karakterin sırtı ve kafası karanlıkta kaybolmasın
const warmRim = new THREE.PointLight(0xffb27a, 2.6, 4.5, 2);
warmRim.position.set(1.1, 2.0, 2.3);
scene.add(warmRim);

/* ---------------- yardımcılar ---------------- */
const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0.12, ...opts });

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* ---------------- oda ---------------- */
const room = new THREE.Group();
scene.add(room);

// zemin
const floorTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#080e18";
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(56,189,248,0.16)";
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
})();

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 14),
  new THREE.MeshStandardMaterial({ map: floorTex, color: 0x8fa9c8, roughness: 0.72, metalness: 0.3 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
room.add(floor);

// arka duvar
const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a1120, roughness: 0.95, metalness: 0.05 });
const backWall = box(9, 4.4, 0.16, wallMat, 0, 2.2, -2.35);
room.add(backWall);

// tavan ışık hattı
const ceiling = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.04, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x9ad8ff, emissiveIntensity: 1.6 })
);
ceiling.position.set(0, 3.05, -1.45);
room.add(ceiling);

// halı
const rug = new THREE.Mesh(
  new THREE.CircleGeometry(1.25, 48),
  new THREE.MeshStandardMaterial({ color: 0x101c2e, roughness: 1, metalness: 0 })
);
rug.rotation.x = -Math.PI / 2;
rug.position.set(0, 0.012, 0.35);
rug.receiveShadow = true;
room.add(rug);

/* ---------------- masa ---------------- */
const deskMat = mat(0x16223a, { roughness: 0.72, metalness: 0.2 });
const desk = new THREE.Group();
desk.add(box(2.5, 0.06, 0.92, deskMat, 0, 0.78, 0));
desk.add(box(0.06, 0.78, 0.06, deskMat, -1.18, 0.39, -0.32));
desk.add(box(0.06, 0.78, 0.06, deskMat, 1.18, 0.39, -0.32));
// arka panel
desk.add(box(2.4, 0.42, 0.03, mat(0x101a2c), 0, 0.6, -0.44));
room.add(desk);

// klavye
const keyboard = new THREE.Group();
keyboard.position.set(0.02, 0.815, 0.16);
keyboard.add(box(0.62, 0.022, 0.2, mat(0x1b2740, { roughness: 0.5 }), 0, 0, 0));
const keyMat = new THREE.MeshStandardMaterial({ color: 0x2a3a5c, emissive: 0x0f1b2e, roughness: 0.6 });
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 12; c++) {
    const k = box(0.042, 0.012, 0.042, keyMat, -0.27 + c * 0.049, 0.016, -0.055 + r * 0.055);
    keyboard.add(k);
  }
}
room.add(keyboard);

// kupa
const mug = new THREE.Group();
mug.position.set(0.72, 0.81, 0.2);
mug.add(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.11, 20), mat(0xdbe6f8, { roughness: 0.35 })));
const handle = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.008, 8, 18), mat(0xdbe6f8, { roughness: 0.35 }));
handle.rotation.y = Math.PI / 2;
handle.position.set(0.055, 0, 0);
mug.add(handle);
room.add(mug);

// defter + kalem
room.add(box(0.26, 0.012, 0.19, mat(0x1f2c48), -0.78, 0.792, 0.1));
const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), mat(0x38bdf8, { emissive: 0x0b3a52 }));
pen.rotation.z = Math.PI / 2;
pen.rotation.y = 0.4;
pen.position.set(-0.72, 0.802, 0.24);
room.add(pen);

/* ---------------- monitör ---------------- */
const monitor = new THREE.Group();
monitor.position.set(0, 0.16, -0.72);
// ekranı kameraya doğru hafifçe eğ: perspektif kısalması azalsın
monitor.rotation.x = 0.16;
monitor.scale.setScalar(1.18);
room.add(monitor);

monitor.add(box(0.24, 0.14, 0.09, mat(0x121c2f), 0, 0.75, 0.02));
monitor.add(box(0.46, 0.022, 0.22, mat(0x101a2b), 0, 0.545, 0.06));

// ekran dokusu
const SCREEN_W = 1600;
const SCREEN_H = 890;
const screenCanvas = document.createElement("canvas");
screenCanvas.width = SCREEN_W;
screenCanvas.height = SCREEN_H;
const ctx = screenCanvas.getContext("2d");

const screenTex = new THREE.CanvasTexture(screenCanvas);
screenTex.colorSpace = THREE.SRGBColorSpace;
screenTex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
screenTex.minFilter = THREE.LinearMipmapLinearFilter;
screenTex.magFilter = THREE.LinearFilter;

const screenMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2.04, 1.133),
  new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
);
screenMesh.position.set(0, 1.295, -0.035);
monitor.add(screenMesh);

// çerçeve
const frameMat = mat(0x0d1524, { roughness: 0.35, metalness: 0.55 });
monitor.add(box(2.1, 0.075, 0.06, frameMat, 0, 1.9, -0.03));
monitor.add(box(2.1, 0.075, 0.06, frameMat, 0, 0.69, -0.03));
monitor.add(box(0.06, 1.29, 0.06, frameMat, -1.02, 1.295, -0.03));
monitor.add(box(0.06, 1.29, 0.06, frameMat, 1.02, 1.295, -0.03));
monitor.add(box(2.1, 1.29, 0.03, mat(0x0a1120), 0, 1.295, -0.06));
// stand
monitor.add(box(0.075, 0.2, 0.06, mat(0x151f33), 0, 0.65, -0.03));

/* ---------------- karakter ---------------- */
const hero = new THREE.Group();
const heroBaseX = -0.2;
const heroBaseY = -0.2;
hero.position.set(heroBaseX, heroBaseY, 0.55);
room.add(hero);

const skin = mat(0xd9a17f, { roughness: 0.85, metalness: 0 });
const shirt = mat(0x1b2744, { roughness: 0.9 });
const hairMat = mat(0x3a2a1e, { roughness: 0.92 });
const gearMat = mat(0x0d1424, { roughness: 0.5, metalness: 0.4 });

// koltuk
const chair = new THREE.Group();
chair.position.set(0, 0, 0.3);
hero.add(chair);
chair.add(box(0.6, 0.5, 0.1, mat(0x0b1220, { roughness: 0.85 }), 0, 0.84, 0.26));
chair.add(box(0.56, 0.09, 0.5, mat(0x0c1524), 0, 0.5, 0.02));
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), mat(0x142033, { metalness: 0.6 }));
pole.position.set(0, 0.25, 0.02);
chair.add(pole);
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 20), mat(0x101a2b, { metalness: 0.5 }));
base.position.set(0, 0.03, 0.02);
chair.add(base);

// gövde
const torso = new THREE.Group();
torso.position.set(0, 0.98, 0);
hero.add(torso);
const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 8, 20), shirt);
torsoMesh.scale.set(1.16, 1, 0.86);
torsoMesh.castShadow = true;
torso.add(torsoMesh);
// sırt detayı
const strap = box(0.05, 0.4, 0.02, mat(0x24314f), 0, 0.02, 0.18);
torso.add(strap);

// kollar
const arms = [];
[-1, 1].forEach((side) => {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.235, 0.13, 0.02);
  torso.add(shoulder);
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 6, 12), shirt);
  upper.position.set(side * 0.02, -0.09, 0.09);
  upper.rotation.x = -0.5;
  upper.castShadow = true;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.set(side * 0.02, -0.19, 0.19);
  shoulder.add(elbow);
  const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 6, 12), shirt);
  fore.position.set(0, -0.02, 0.12);
  fore.rotation.x = -1.35;
  fore.castShadow = true;
  elbow.add(fore);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), skin);
  hand.position.set(0, 0.02, 0.26);
  elbow.add(hand);

  arms.push({ shoulder, elbow, side });
});

// kafa
const headPivot = new THREE.Group();
headPivot.position.set(0, 1.34, 0.01);
hero.add(headPivot);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 18), skin);
head.scale.set(1, 1.08, 1.02);
head.castShadow = true;
headPivot.add(head);
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 12), skin);
neck.position.set(0, -0.13, 0);
headPivot.add(neck);

// saç
const hair = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), hairMat);
hair.position.set(0, 0.022, 0.022);
hair.scale.set(1, 1.02, 0.97);
headPivot.add(hair);

// kulaklar (arkadan bakışta kafa okunsun)
[-1, 1].forEach((side) => {
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skin);
  ear.position.set(side * 0.134, -0.012, 0.004);
  headPivot.add(ear);
});

// ense
const nape = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.06, 14), skin);
nape.position.set(0, -0.125, 0.01);
headPivot.add(nape);

// kulaklık
const band = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.02, 10, 28, Math.PI), gearMat);
headPivot.add(band);
[-1, 1].forEach((side) => {
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.05, 18), gearMat);
  cup.rotation.z = Math.PI / 2;
  cup.position.set(side * 0.15, -0.012, 0);
  headPivot.add(cup);
  const pad = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.011, 8, 16), mat(0x24314f));
  pad.rotation.y = Math.PI / 2;
  pad.position.set(side * 0.176, -0.012, 0);
  headPivot.add(pad);
});
const led = new THREE.Mesh(
  new THREE.SphereGeometry(0.012, 10, 8),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 3 })
);
led.position.set(0.142, 0.02, 0.035);
headPivot.add(led);

// ter damlaları
const sweats = [];
[-0.16, -0.1, -0.05].forEach((offset) => {
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 1.2, transparent: true, opacity: 0 })
  );
  drop.position.set(0.17, 0.02, 0.03 + offset);
  headPivot.add(drop);
  sweats.push({ mesh: drop, offset: Math.random(), speed: 0.7 + Math.random() * 0.5 });
});

/* ---------------- ekran dokusu çizimi ---------------- */
const TIER_ORDER = ["users", "cdn", "lb", "autoscale", "api", "redis", "kafka", "db", "replica", "shard"];

// monitördeki kart yerleşimi (yüzdeler): 4 sütun, çakışma yok
const SCREEN_POS = {
  users: { x: 12, y: 50 },
  cdn: { x: 36, y: 26 },
  lb: { x: 36, y: 50 },
  autoscale: { x: 36, y: 74 },
  api: { x: 60, y: 50 },
  redis: { x: 60, y: 26 },
  kafka: { x: 60, y: 74 },
  db: { x: 84, y: 50 },
  replica: { x: 84, y: 74 },
  shard: { x: 84, y: 26 }
};

let lastState = {
  unlocked: ["users", "api", "db"],
  edges: [["users", "api"], ["api", "db"]],
  p99: "— ms",
  error: "0.00%",
  rps: "0",
  flash: null
};

// "wide": sahnedeki topoloji · "compact": mobil için 2 sütunlu pano
let layoutMode = "wide";

function unlockedList() {
  const set = new Set(lastState.unlocked);
  return TIER_ORDER.filter((id) => set.has(id));
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// uzun etiketleri kutuya sığdır (küçült, asla taşırma)
function fitFont(g, text, maxWidth, start, weight) {
  let size = start;
  for (;;) {
    g.font = weight + " " + size + "px 'Space Grotesk', system-ui, sans-serif";
    if (g.measureText(text).width <= maxWidth || size <= 18) break;
    size -= 2;
  }
  return size;
}

function drawScreen() {
  const g = ctx;
  const W = SCREEN_W;
  const H = SCREEN_H;
  const compact = layoutMode === "compact";
  const ids = unlockedList();
  const flashOn = lastState.flash && performance.now() - lastState.flash.at < 950;
  const pulse = flashOn ? 0.5 + 0.5 * Math.sin((performance.now() - lastState.flash.at) / 60) : 0;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0a1e33");
  bg.addColorStop(1, "#050e1a");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // ızgara
  g.strokeStyle = "rgba(56,189,248,0.08)";
  g.lineWidth = 2;
  for (let x = 0; x <= W; x += 64) { g.beginPath(); g.moveTo(x, 172); g.lineTo(x, H); g.stroke(); }
  for (let y = 172; y <= H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

  // üst bar
  g.fillStyle = "rgba(7,14,24,0.94)";
  g.fillRect(0, 0, W, 62);
  g.fillStyle = "#f87171"; g.beginPath(); g.arc(32, 31, 7, 0, 7); g.fill();
  g.fillStyle = "#fbbf24"; g.beginPath(); g.arc(54, 31, 7, 0, 7); g.fill();
  g.fillStyle = "#34d399"; g.beginPath(); g.arc(76, 31, 7, 0, 7); g.fill();
  g.fillStyle = "rgba(210,224,240,0.95)";
  g.font = "500 27px 'Space Grotesk', system-ui, sans-serif";
  g.textAlign = "left";
  g.fillText("viber27 · prod", 96, 40);
  g.fillStyle = "rgba(52,211,153,0.95)";
  g.font = "600 25px 'Space Grotesk', system-ui, sans-serif";
  g.textAlign = "right";
  g.fillText("● live", W - 40, 40);
  g.textAlign = "left";

  // KPI şeridi (üstte: karakterin kafası buraya ulaşmaz)
  g.fillStyle = "rgba(9,18,30,0.95)";
  g.fillRect(0, 62, W, 110);
  g.strokeStyle = "rgba(148,163,184,0.16)";
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 172); g.lineTo(W, 172); g.stroke();

  const fmtRps = (raw) => {
    const v = Number(String(raw).replace(/\D/g, "")) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(v % 1000000 ? 1 : 0) + "M";
    if (v >= 1000) return Math.round(v / 1000) + "K";
    return String(v);
  };

  const kpis = [
    ["RPS", fmtRps(lastState.rps)],
    ["P99", lastState.p99],
    ["ERROR", lastState.error]
  ];
  kpis.forEach(([label, value], i) => {
    const cx = 60 + i * ((W - 120) / 3);
    g.textAlign = "left";
    g.fillStyle = "rgba(170,190,215,0.95)";
    g.font = "600 22px 'Space Grotesk', system-ui, sans-serif";
    g.fillText(label, cx, 100);
    g.fillStyle = label === "ERROR" && parseFloat(value) > 1 ? "#fca5a5" : "#ffffff";
    g.font = "700 48px 'Space Grotesk', system-ui, sans-serif";
    g.fillText(value, cx, 152);
  });

  const px = (p) => 80 + (p / 100) * (W - 160);
  const py = (p) => 200 + (p / 100) * (H - 240);

  // bağlantı hatları (yalnızca geniş modda)
  if (!compact) {
    const on = new Set(ids);
    lastState.edges.forEach(([a, b]) => {
      const na = SCREEN_POS[a];
      const nb = SCREEN_POS[b];
      if (!na || !nb || !on.has(a) || !on.has(b)) return;
      g.strokeStyle = "rgba(56,189,248,0.75)";
      g.lineWidth = 6;
      g.setLineDash([16, 12]);
      g.beginPath();
      g.moveTo(px(na.x), py(na.y));
      g.lineTo(px(nb.x), py(nb.y));
      g.stroke();
    });
    g.setLineDash([]);
  }

  // düğüm kartları
  ids.forEach((id, i) => {
    const n = NODES[id];
    let cx;
    let cy;
    let w;
    let h;
    if (compact) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      w = 712;
      h = 112;
      cx = 60 + 712 / 2 + col * 748;
      cy = 214 + row * 132;
    } else {
      const pos = SCREEN_POS[id] || n;
      w = 322;
      h = 100;
      cx = px(pos.x);
      cy = py(pos.y);
    }

    const x = cx - w / 2;
    const y = cy - h / 2;

    g.save();
    g.shadowColor = "rgba(56,189,248,0.5)";
    g.shadowBlur = 24;
    g.fillStyle = "rgba(26,56,94,0.98)";
    roundRect(g, x, y, w, h, 18);
    g.fill();
    g.restore();

    g.lineWidth = 7;
    g.strokeStyle = "#7dd3fc";
    if (flashOn && lastState.flash.id === id) {
      g.strokeStyle = "rgba(52,211,153," + (0.55 + 0.45 * pulse).toFixed(2) + ")";
      g.lineWidth = 9;
    }
    g.stroke();

    const pad = compact ? 34 : 24;
    const subSize = compact ? 29 : 23;
    const labelSize = fitFont(g, n.label, w - pad * 2, compact ? 60 : 48, "700");
    const hasSub = Boolean(n.sub);

    g.textAlign = "center";
    g.fillStyle = "#ffffff";
    g.fillText(n.label, cx, cy + (hasSub ? -3 : labelSize * 0.34));

    if (hasSub) {
      g.fillStyle = "rgba(191,224,255,0.96)";
      g.font = "500 " + subSize + "px 'Space Grotesk', system-ui, sans-serif";
      g.fillText(n.sub, cx, cy + labelSize * 0.88);
    }
    g.textAlign = "left";
  });

  screenTex.needsUpdate = true;
}

drawScreen();

/* ---------------- trafik noktaları (ekran önünde 3B) ---------------- */
const dotGeo = new THREE.SphereGeometry(0.008, 8, 6);
const dotMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.6 });
const dots = [];
for (let i = 0; i < 16; i++) {
  const m = new THREE.Mesh(dotGeo, dotMat);
  m.position.set(0, 1.29, 0);
  monitor.add(m);
  dots.push({ mesh: m, edge: null, t: Math.random(), speed: 0.3 + Math.random() * 0.4 });
}

function screenPoint(nx, ny) {
  // nx, ny: 0..1 ekran uzayı → monitör lokal koordinatı
  return new THREE.Vector3(-1.02 + nx * 2.04, 1.8615 - ny * 1.133, 0.012);
}

/* ---------------- durum uygulama ---------------- */
let mood = "idle";
let moodAt = 0;
let shakeAmp = 0;
let screenTint = 0;

function applyState(s) {
  if (!s) return;
  const prevUnlocked = lastState.unlocked.join(",");
  lastState = {
    unlocked: s.unlocked || lastState.unlocked,
    edges: s.edges || lastState.edges,
    p99: s.p99 || lastState.p99,
    error: s.error || lastState.error,
    rps: s.rps || lastState.rps,
    flash: lastState.flash
  };
  if (s.fresh) {
    lastState.flash = { id: s.fresh, at: performance.now() };
    setTimeout(drawScreen, 1000);
  }
  drawScreen();
  if (prevUnlocked !== lastState.unlocked.join(",")) {
    fastRedraw(700);
  }
  if (s.mood) {
    mood = s.mood;
    moodAt = performance.now();
    led.material.color.set(mood === "panic" ? 0xf87171 : mood === "happy" ? 0x34d399 : 0x38bdf8);
    led.material.emissive.set(led.material.color);
  }
}

let redrawUntil = 0;
function fastRedraw(ms) {
  redrawUntil = Math.max(redrawUntil, performance.now() + ms);
  if (!fastLoop) {
    fastLoop = true;
    requestAnimationFrame(tickFast);
  }
}
let fastLoop = false;
function tickFast() {
  drawScreen();
  if (performance.now() < redrawUntil) requestAnimationFrame(tickFast);
  else fastLoop = false;
}

/* ---------------- animasyon ---------------- */
const clock = new THREE.Clock();
let running = true;
let frameCount = 0;
let slowFrames = 0;
let degraded = false;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

function animate() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const now = performance.now();
  const panic = mood === "panic";
  const happy = mood === "happy";
  const dead = mood === "dead";

  // nefes / oturuş
  const bob = reduced ? 0 : Math.sin(t * 1.6) * 0.012;
  const hop = happy && !reduced ? Math.abs(Math.sin((now - moodAt) / 190)) * 0.07 : 0;
  hero.position.y = heroBaseY + bob + hop;

  // panik titremesi
  shakeAmp += ((panic && !reduced ? 0.014 : 0) - shakeAmp) * Math.min(1, dt * 6);
  hero.position.x = heroBaseX + (reduced ? 0 : (Math.random() - 0.5) * shakeAmp);
  torso.rotation.z = reduced ? 0 : (Math.random() - 0.5) * shakeAmp * 0.5;

  // kafa
  if (dead) {
    headPivot.rotation.x += (0.42 - headPivot.rotation.x) * Math.min(1, dt * 4);
    headPivot.rotation.y *= 0.9;
  } else {
    headPivot.rotation.x += (0 - headPivot.rotation.x) * Math.min(1, dt * 5);
    const look = reduced ? 0 : Math.sin(t * 0.55) * 0.16 + (panic ? Math.sin(t * 9) * 0.16 : 0);
    headPivot.rotation.y += (look - headPivot.rotation.y) * Math.min(1, dt * 5);
  }

  // kollar: yazma + sevinç
  arms.forEach(({ elbow, side }, i) => {
    const typing = reduced ? 0 : Math.sin(t * 12 + i * 1.7) * 0.05;
    let target = typing;
    if (happy && !reduced) target = -1.15 + Math.sin((now - moodAt) / 260 + i) * 0.1;
    if (dead) target = 0.35;
    elbow.rotation.x += (target - elbow.rotation.x) * Math.min(1, dt * (happy ? 7 : 4));
    elbow.rotation.z += ((side * (happy ? 0.35 : 0)) - elbow.rotation.z) * Math.min(1, dt * 4);
  });

  // ter
  sweats.forEach((s, i) => {
    const active = panic && !reduced;
    const m = s.mesh;
    const phase = ((now / 1000) * s.speed + s.offset) % 1;
    m.material.opacity = active ? Math.max(0, 0.9 - phase) : 0;
    m.position.y = 0.02 - phase * 0.18;
    m.position.z = 0.03 + (i - 1) * 0.05;
  });

  // ekran parlaklığı
  const targetTint = happy ? 0.24 : panic ? 0.12 : 0;
  screenTint += (targetTint - screenTint) * Math.min(1, dt * 3);
  screenMesh.material.color.setRGB(1 - screenTint * 0.75, 1 - screenTint * 0.25, 1 - screenTint * 0.9);
  screenGlow.intensity = 4.6 + (happy ? 2.4 : 0) + Math.sin(t * 2) * 0.2;

  // trafik noktaları
  const edges = layoutMode === "wide" ? lastState.edges.filter(([a, b]) => NODES[a] && NODES[b]) : [];
  dots.forEach((d) => {
    if (!edges.length) { d.mesh.visible = false; return; }
    d.mesh.visible = true;
    if (!d.edge) d.edge = edges[Math.floor(Math.random() * edges.length)];
    d.t += dt * d.speed;
    if (d.t > 1) {
      d.t = 0;
      d.edge = edges[Math.floor(Math.random() * edges.length)];
    }
    const [a, b] = d.edge;
    const pa = SCREEN_POS[a] || NODES[a];
    const pb = SCREEN_POS[b] || NODES[b];
    // kartların üstünden geçmesin: yalnızca aradaki boşlukta ak
    const tt = 0.2 + d.t * 0.6;
    const nx = pa.x + (pb.x - pa.x) * tt;
    const ny = pa.y + (pb.y - pa.y) * tt;
    const p = screenPoint((80 + (nx / 100) * 1440) / SCREEN_W, (200 + (ny / 100) * (SCREEN_H - 240)) / SCREEN_H);
    d.mesh.position.copy(p);
  });

  // kamera paralaks
  if (!reduced) {
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2.5);
  }
  camera.position.x = camBase.x + pointer.x * 0.36;
  camera.position.y = camBase.y + pointer.y * 0.16;
  camera.lookAt(camLook);

  // yavaş cihaz koruması
  frameCount++;
  if (!degraded && frameCount > 40) {
    if (dt > 0.034) slowFrames++;
    if (slowFrames > 24) {
      degraded = true;
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      key.castShadow = false;
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

/* ---------------- boyut ---------------- */
function resize() {
  const host = canvas.parentElement;
  const w = host.clientWidth || 1;
  const h = host.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const aspect = w / h;

  // ekran dokusu yerleşimi: dar tuvalde 2 sütunlu pano
  const nextMode = w < 620 ? "compact" : "wide";
  if (nextMode !== layoutMode) {
    layoutMode = nextMode;
    drawScreen();
  }

  // geniş: omuz üstü · dar: monitörü kadraja sığdıran yakın plan
  if (aspect < 1) {
    camBase.set(0, 2.36, 3.12);
    camLook.set(0, 1.55, -0.5);
  } else if (aspect < 1.4) {
    camBase.set(0, 2.38, 3.1);
    camLook.set(0, 1.52, -0.5);
  } else {
    camBase.set(0, 2.42, 3.2);
    camLook.set(0, 1.52, -0.5);
  }

  camera.updateProjectionMatrix();
  drawScreen();
}

window.addEventListener("resize", resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement);

window.addEventListener("pointermove", (e) => {
  if (reduced) return;
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    running = false;
  } else if (!running) {
    running = true;
    clock.getDelta();
    animate();
  }
});

/* ---------------- bağlan ---------------- */
resize();
animate();
document.body.classList.add("has-3d");

if (bus) {
  bus.on((type, payload) => {
    if (type === "sync") applyState(payload);
  });
  if (window.ViberSnapshot) applyState(window.ViberSnapshot());
}
window.ViberScene = { applyState, THREE };
