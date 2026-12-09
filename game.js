/* ============================================================
   Viber 2027 · System Design Arena
   0'dan 1M RPS'e: her aşamada bir darboğaz, dört seçenek.
   Oyun mantığı (DOM) + 3D sahne köprüsü (ViberBus).
   ============================================================ */

(function () {
  "use strict";

  /* ---------- mimari düğümleri ---------- */
  const NODES = {
    users:     { x: 9,  y: 48, icon: "👥", label: "Kullanıcılar", sub: "web + mobil" },
    cdn:       { x: 27, y: 15, icon: "🌐", label: "CDN",         sub: "edge cache" },
    lb:        { x: 30, y: 48, icon: "⚖️", label: "Load Balancer", sub: "L7" },
    api:       { x: 50, y: 48, icon: "⚙️", label: "API",          sub: "1 pod" },
    redis:     { x: 50, y: 13, icon: "🧠", label: "Redis",        sub: "cache" },
    kafka:     { x: 70, y: 13, icon: "📨", label: "Kafka",        sub: "kuyruk" },
    db:        { x: 72, y: 48, icon: "🗄️", label: "Postgres",     sub: "primary" },
    replica:   { x: 72, y: 76, icon: "📗", label: "Read Replica", sub: "okuma" },
    shard:     { x: 91, y: 48, icon: "🧩", label: "Shard 2",      sub: "bölünmüş" },
    autoscale: { x: 30, y: 76, icon: "📈", label: "Autoscaler",   sub: "yüke göre" }
  };

  const INITIAL_NODES = ["users", "api", "db"];
  const INITIAL_EDGES = [["users", "api"], ["api", "db"]];

  /* ---------- aşamalar ---------- */
  const STAGES = [
    {
      rps: "1K RPS",
      value: 1000,
      p99bad: "1.240 ms",
      p99good: "180 ms",
      title: "İlk gerçek trafik",
      desc: "Ürün dün gece Hacker News'te paylaşıldı. Sabahtan beri saniyede ~1.000 istek var. Tek API sunucusunun CPU'su %95, p99 1,2 saniye. Bütçe var ama kimse henüz bir şey kurmak istemiyor.",
      bottleneck: "API · CPU %95 · tek makine",
      correct: "vscale",
      unlock: { nodes: [], edges: [], apiSub: "8 vCPU" },
      options: [
        { id: "vscale", icon: "⬆️", title: "Dikey ölçekle", sub: "2 vCPU → 8 vCPU, 32 GB RAM",
          ok: "Doğru. 1.000 RPS tek güçlü makineye rahat sığar. Önce en hızlı ve en ucuz çözüm: sunucuya kaynak ekle.",
          note: "Dikey ölçekleme (scale-up) hızlıdır ama bir tavanı vardır; en büyük makine bile bir gün yetmez." },
        { id: "shard", icon: "🧩", title: "Hemen 8 shard'a böl", sub: "Veritabanını baştan parçala",
          ok: "Sharding veriyi böler, ama yük henüz CPU'da. 1.000 RPS'te parçalamak operasyonel karmaşıklığı 10 katına çıkarır.",
          note: "Erken optimizasyon: en pahalı hatalardan biri, ölçmediğin sorunu çözmeye çalışmak." },
        { id: "cdn", icon: "🌐", title: "Global CDN kur", sub: "Statik varlıkları edge'e taşı",
          ok: "CDN statik dosyaları hızlandırır. Senin darboğazın CPU'da hesaplanan API cevapları; CDN bu yükü taşımıyor.",
          note: "CDN doğru araç, yanlış zaman. Aşama 5'te işine yarayacak." },
        { id: "micro", icon: "🧱", title: "Mikroservislere ayır", sub: "API'yi 12 ayrı servise böl",
          ok: "Mikroservis yükü azaltmaz, artırır: her istek 4-5 ağ atlaması yapar. Küçük ekipte bu bir hız kaybıdır.",
          note: "Dağıtım, ölçekleme değildir. Önce kapasite, sonra sınırlar." }
      ]
    },
    {
      rps: "10K RPS",
      value: 10000,
      p99bad: "980 ms",
      p99good: "92 ms",
      title: "Aynı veri, bin kere",
      desc: "Trafik 10.000 RPS. Her sayfa görüntülemesi aynı ürün ve kullanıcı kayıtlarını tekrar tekrar okuyor. Postgres CPU'su %98; sonuçların çoğu bir saniye öncekinin aynısı.",
      bottleneck: "Postgres · %98 CPU · tekrarlı okuma",
      correct: "redis",
      unlock: { nodes: ["redis"], edges: [["api", "redis"]], apiSub: "8 vCPU" },
      options: [
        { id: "redis", icon: "🧠", title: "Redis cache ekle", sub: "Sıcak veriyi bellekten servis et",
          ok: "Doğru. Aynı veri saniyede binlerce kez okunuyor; bir kez DB'den okuyup bellekten dağıtmak en büyük kazanç.",
          note: "Cache-aside: okumada önce cache'e bak, ıskalarsan DB'den oku ve yaz. TTL ile tazeliği ayarlarsın." },
        { id: "dbscale", icon: "🗄️", title: "Veritabanını 4 kat büyüt", sub: "64 vCPU, 256 GB RAM",
          ok: "Daha büyük veritabanı aynı sorguyu yine binlerce kez çalıştırır. Pahalı ve geçici bir rahatlama.",
          note: "Tekrarlı işi hızlandırmak yerine ortadan kaldırmak gerekir." },
        { id: "queue", icon: "📨", title: "Kafka kuyruğu ekle", sub: "Okumaları asenkron yap",
          ok: "Kuyruk yazmayı tamponlar. Buradaki yük okuma; kuyruk bir okumayı hızlandırmaz.",
          note: "Asenkron çözümler yazma patlamaları içindir, okuma tekrarı için değil." },
        { id: "local", icon: "💾", title: "Her pod kendi belleğinde tutsun", sub: "Process içi cache",
          ok: "Pod başına cache tutarsızlık yaratır: biri yeni fiyatı görür, diğeri eskiyi. Ortak bir cache katmanı gerekir.",
          note: "Dağıtık sistemde tek doğruluk kaynağı şart; yerel bellek bunu bozar." }
      ]
    },
    {
      rps: "100K RPS",
      value: 100000,
      p99bad: "1.460 ms",
      p99good: "68 ms",
      title: "Tek pod tavanı",
      desc: "100.000 RPS. Sunucu 32 vCPU ile yine %100'de. İşi makineler arasında bölmenin zamanı geldi ama istemciler hâlâ tek bir adrese gidiyor.",
      bottleneck: "Tek API pod · yatay ölçek yok",
      correct: "lb",
      unlock: { nodes: ["lb"], edges: [["users", "lb"], ["lb", "api"]], apiSub: "3 pod" },
      options: [
        { id: "lb", icon: "⚖️", title: "Load balancer + 3 pod", sub: "L7 LB, trafiği dağıtsın",
          ok: "Doğru. Yatay ölçekleme: birden çok kopya ve önlerinde trafiği bölen bir load balancer. Tek makine tavanına çarptın.",
          note: "Yatay ölçekleme (scale-out) doğrusal büyür; LB sağlık kontrolüyle ölü pod'a trafik göndermez." },
        { id: "bigger", icon: "⬆️", title: "96 vCPU'ya çık", sub: "Makineyi üç katı büyüt",
          ok: "Tek makine hâlâ tek hata noktası ve sert bir tavan. 96 vCPU da bu trafikte birkaç hafta sonra yetmez.",
          note: "Dikey ölçeklemenin sonu vardır; donanım fiyatı doğrusal değil, üstel artar." },
        { id: "dns", icon: "🔁", title: "DNS round-robin", sub: "A kaydına 3 IP yaz",
          ok: "DNS sağlık kontrolü yapmaz; ölen pod'a trafik göndermeye devam eder. TTL yüzünden dağıtım da kabadır.",
          note: "DNS yük dengeleme, LB'nin yerini tutmaz: anlık durumu bilmez." },
        { id: "ws", icon: "🔌", title: "Her şeyi WebSocket'e çevir", sub: "Uzun bağlantı, az istek",
          ok: "WebSocket bağlantıyı uzun tutar; istek sayısını azaltmaz, state'i sunucuda biriktirir ve ölçeklemeyi zorlaştırır.",
          note: "Taşıma katmanını değiştirmek, kapasite problemini çözmez." }
      ]
    },
    {
      rps: "250K RPS",
      value: 250000,
      p99bad: "2.100 ms",
      p99good: "56 ms",
      title: "Okuma yükü ve yazma kaybı",
      desc: "250.000 RPS. Cache ıskaladığında tüm okuma tek Postgres'e düşüyor. Yazma işlemleri (sipariş, log, bildirim) isteği bekletiyor; kullanıcı 'kaydediliyor…' ekranında kalıyor.",
      bottleneck: "Postgres primary · okuma %90, yazma bloklu",
      correct: "replica",
      unlock: { nodes: ["replica", "kafka"], edges: [["db", "replica"], ["api", "kafka"]], apiSub: "3 pod" },
      options: [
        { id: "replica", icon: "📗", title: "Read replica + Kafka kuyruğu", sub: "Okuma replikaya, yazma kuyruğa",
          ok: "Doğru. Okumalar replikalara dağıtılır, yazmalar Kafka'da tamponlanıp arka planda işlenir. Kullanıcı artık beklemez.",
          note: "Okuma/yazma ayrımı: CQRS'e giden ilk adım. Replika gecikmesi (lag) hesaba katılmalı." },
        { id: "index", icon: "🗂️", title: "Bütün kolonlara index ekle", sub: "Sorguları hızlandır",
          ok: "Index okumayı hızlandırır ama her yazmayı yavaşlatır ve disk maliyetini büyütür. Sorun sorgu değil, hacim.",
          note: "Index bir iyileştirme, ölçekleme değil." },
        { id: "nocache", icon: "🧹", title: "Cache'i kapat", sub: "Tutarlılık için her şeyi DB'den oku",
          ok: "Cache'i kapatmak çözdüğün sorunu geri getirir: tüm okuma yükü yeniden veritabanına döner.",
          note: "Tutarlılık ve performans bir denge; cache'i kapatmak dengeyi tek tarafa devirir." },
        { id: "mega", icon: "🏗️", title: "Tek dev veritabanı", sub: "128 vCPU, 1 TB RAM",
          ok: "Tek makineye RAM eklemek yatay ölçeklenmez ve tek hata noktası kalır. 250K RPS'te bu yeterli değil.",
          note: "Yazma ölçeklemesi bölmekle (partition) veya kuyrukla olur." }
      ]
    },
    {
      rps: "600K RPS",
      value: 600000,
      p99bad: "2.600 ms",
      p99good: "48 ms",
      title: "Dünyaya yayıldın",
      desc: "600.000 RPS. Kullanıcıların yarısı Avrupa dışında. Her sayfa açılışında aynı JS, CSS ve görseller origin'den geliyor; uzak bölgelerde ilk boya 4 saniye.",
      bottleneck: "Origin · 5 kıtadan aynı statik dosyalar",
      correct: "cdn",
      unlock: { nodes: ["cdn"], edges: [["users", "cdn"]] },
      options: [
        { id: "cdn", icon: "🌐", title: "CDN + edge cache", sub: "İçeriği kullanıcıya en yakın noktaya taşı",
          ok: "Doğru. Statik ve önbelleklenebilir içerik edge'den servis edilir; origin yükü ve gecikme aynı anda düşer.",
          note: "Cache-Control ile TTL verirsin; içerik değişince purge edersin. Push mu pull mu, ihtiyaca göre." },
        { id: "central", icon: "🏢", title: "Tek bölgede daha çok sunucu", sub: "Frankfurt'ta 3 kat kapasite",
          ok: "Kapasite artar ama mesafe aynı kalır. Işık hızı pazarlık kabul etmez: gecikme coğrafidir.",
          note: "Kapasite ve gecikme ayrı problemlerdir." },
        { id: "inline", icon: "📦", title: "Görselleri base64 göm", sub: "İstek sayısını azalt",
          ok: "Base64 dosyayı yaklaşık %33 büyütür ve tarayıcı cache'ini devre dışı bırakır; her sayfa daha yavaş açılır.",
          note: "İstek sayısını azaltmak, aktarılan baytı artırıyorsa kötü bir takastır." },
        { id: "merge", icon: "🧷", title: "Tüm API'yi tek endpoint'e indir", sub: "Overhead azalsın",
          ok: "Tek endpoint tek darboğaz demek. Ayrıca mobil istemciye gereksiz veri taşır.",
          note: "Birleştirmek kolay görünür; ölçekte esneklik kaybettirir." }
      ]
    },
    {
      rps: "1M RPS",
      value: 1000000,
      p99bad: "3.200 ms",
      p99good: "34 ms",
      title: "Black Friday · 1M RPS",
      desc: "1.000.000 RPS. Tek veritabanı shard'ı sıcak; ani zirvelerde pod sayısı sabit kaldığı için 90 saniye boyunca 503 dönüyorsun. Panelde kırmızı bir duvar var.",
      bottleneck: "Hot shard + sabit kapasite",
      correct: "shard",
      unlock: { nodes: ["shard", "autoscale"], edges: [["api", "shard"], ["autoscale", "api"]] },
      options: [
        { id: "shard", icon: "📈", title: "Sharding + autoscaling", sub: "Sıcak shard'ı böl, pod sayısını yüke bağla",
          ok: "Doğru. Sıcak shard'ı bölerek yükü dağıtırsın; autoscaling zirveyi kapasiteyle karşılar. 1M RPS'e böyle çıkılır.",
          note: "Shard key seçimi her şeydir: tek bir müşteri tüm yükü taşıyorsa yine sıcak shard olur." },
        { id: "restart", icon: "💥", title: "Primary'yi canlıda yeniden başlat", sub: "Bağlantıları temizle",
          ok: "Canlı veritabanını yeniden başlatmak çöküşü hızlandırır. Bu, bakım penceresi olmadan yapılmaz.",
          note: "Panik refleksi, kök nedeni büyütür." },
        { id: "nolimit", icon: "🚦", title: "Rate limit'i tamamen kaldır", sub: "Her isteği geçir",
          ok: "Limit kaldırıldığında kötü niyetli trafik gerçek kullanıcıyı ezer. Korumayı kaldırmak çözüm değil.",
          note: "Rate limiting bir kapasite aracıdır: sistemi ayakta tutan emniyet valfi." },
        { id: "freeze", icon: "🧊", title: "Cache TTL'ini 24 saate çıkar", sub: "Veritabanını rahatlat",
          ok: "TTL'i uzatmak eski veriyi daha uzun süre servis etmek demek; sıcak shard'ın yükünü de değiştirmez.",
          note: "Bayat veri bir sorunu erteler, çözmez." }
      ]
    }
  ];

  /* ---------- durum ---------- */
  const BEST_KEY = "viber27.best";
  const MUTE_KEY = "viber27.muted";
  // hız bonusu penceresi: bu süre dolunca bonus sıfırlanır
  const BONUS_WINDOW = 25;
  const BONUS_MAX = 60;

  const state = {
    stage: 0,
    lives: 3,
    active: false,
    over: false,
    revealed: new Set(INITIAL_NODES),
    edges: INITIAL_EDGES.map((e) => e.slice()),
    answerLocked: false,
    score: 0,
    streak: 0,
    best: readNumber(BEST_KEY),
    stageStart: 0,
    lastFresh: null
  };

  function readNumber(key) {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch (e) {
      return 0;
    }
  }
  function store(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {
      /* gizli mod: sessizce geç */
    }
  }

  /* ---------- 3D köprüsü ---------- */
  const bus = {
    subs: [],
    on(fn) {
      this.subs.push(fn);
    },
    emit(type, data) {
      this.subs.forEach((fn) => fn(type, data));
    }
  };
  window.ViberBus = bus;

  /* ---------- elemanlar ---------- */
  const $ = (sel) => document.querySelector(sel);
  const el = {
    diagram: $("#diagram"),
    wires: $("#wires"),
    traffic: $("#traffic"),
    stageChip: $("#stage-chip"),
    stageTitle: $("#stage-title"),
    stageDesc: $("#stage-desc"),
    stageBn: $("#stage-bn"),
    options: $("#options"),
    streakPill: $("#streak-pill"),
    bonusWrap: $("#bonus-wrap"),
    bonusVal: $("#bonus-val"),
    bonusTrack: $("#bonus-track"),
    bonusFill: $("#bonus-fill"),
    bonusNote: $("#bonus-note"),
    statStage: $("#stat-stage"),
    statRps: $("#stat-rps"),
    statLatency: $("#stat-latency"),
    statLives: $("#stat-lives"),
    statScore: $("#stat-score"),
    screenRps: $("#screen-rps"),
    screenP99: $("#screen-p99"),
    screenErr: $("#screen-err"),
    sheet: $("#sheet"),
    sheetCard: $(".sheet-card"),
    sheetTag: $("#sheet-tag"),
    sheetTitle: $("#sheet-title"),
    sheetText: $("#sheet-text"),
    sheetNote: $("#sheet-note"),
    sheetScore: $("#sheet-score"),
    sheetBtn: $("#sheet-btn"),
    overlay: $("#overlay"),
    startBtn: $("#start-btn"),
    bestScore: $("#best-score"),
    soundBtn: $("#btn-sound"),
    sceneBadge: $("#scene-badge")
  };

  const nf = (n) => n.toLocaleString("tr-TR");

  /* ---------- ses (WebAudio, dosyasız) ---------- */
  const sound = {
    ctx: null,
    muted: (() => {
      try {
        return localStorage.getItem(MUTE_KEY) === "1";
      } catch (e) {
        return false;
      }
    })(),
    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      return this.ctx;
    },
    tone(freq, dur, opts) {
      if (this.muted) return;
      const ctx = this.init();
      if (!ctx) return;
      const o = opts || {};
      const at = ctx.currentTime + (o.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || "triangle";
      osc.frequency.setValueAtTime(freq, at);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(o.vol || 0.12, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + dur + 0.02);
    },
    good() {
      this.tone(523.25, 0.14, { type: "triangle" });
      this.tone(783.99, 0.18, { type: "triangle", delay: 0.1 });
      this.tone(1046.5, 0.2, { type: "sine", delay: 0.2, vol: 0.08 });
    },
    bad() {
      this.tone(196, 0.22, { type: "sawtooth", to: 96, vol: 0.1 });
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        this.tone(f, 0.3, { type: "triangle", delay: i * 0.11, vol: 0.1 })
      );
    },
    click() {
      this.tone(660, 0.05, { type: "square", vol: 0.045 });
    }
  };

  function paintSound() {
    el.soundBtn.setAttribute("aria-pressed", sound.muted ? "false" : "true");
    el.soundBtn.textContent = sound.muted ? "🔇" : "🔊";
  }

  el.soundBtn.addEventListener("click", () => {
    sound.muted = !sound.muted;
    store(MUTE_KEY, sound.muted ? "1" : "0");
    paintSound();
    if (!sound.muted) sound.click();
  });

  /* ---------- mimariyi çiz (DOM: erişilebilir + 2D yedek) ---------- */
  function buildDiagram() {
    Object.keys(NODES).forEach((id) => {
      const spec = NODES[id];
      const node = document.createElement("div");
      node.className = "node locked";
      node.dataset.id = id;
      node.style.left = spec.x + "%";
      node.style.top = spec.y + "%";
      node.innerHTML =
        '<span class="ico">' + spec.icon + "</span>" +
        '<span class="lbl">' + spec.label + "</span>" +
        (spec.sub ? '<span class="sub">' + spec.sub + "</span>" : "");
      el.diagram.appendChild(node);
    });

    INITIAL_NODES.forEach((id) => unlockNode(id, false));
    drawWires();
    buildTraffic(10);
  }

  function nodeEl(id) {
    return el.diagram.querySelector('.node[data-id="' + id + '"]');
  }

  function unlockNode(id, fresh) {
    const node = nodeEl(id);
    if (!node) return;
    node.classList.remove("locked");
    if (fresh) {
      node.classList.add("fresh");
      setTimeout(() => node.classList.remove("fresh"), 900);
    }
  }

  function setNodeSub(id, text) {
    const node = nodeEl(id);
    if (!node) return;
    const sub = node.querySelector(".sub");
    if (sub) sub.textContent = text;
  }

  function drawWires() {
    el.wires.innerHTML = "";
    state.edges.forEach((pair) => {
      const a = NODES[pair[0]];
      const b = NODES[pair[1]];
      if (!a || !b) return;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", a.x);
      line.setAttribute("y1", a.y);
      line.setAttribute("x2", b.x);
      line.setAttribute("y2", b.y);
      el.wires.appendChild(line);
    });
  }

  function addEdge(pair) {
    const exists = state.edges.some((e) => e[0] === pair[0] && e[1] === pair[1]);
    if (!exists) state.edges.push(pair);
    drawWires();
  }

  function buildTraffic(count) {
    el.traffic.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.top = 18 + Math.random() * 64 + "%";
      dot.style.setProperty("--delay", (Math.random() * 4).toFixed(2) + "s");
      dot.style.setProperty("--dur", (3 + Math.random() * 3).toFixed(2) + "s");
      el.traffic.appendChild(dot);
    }
  }

  function setTrafficSpeed(stageIndex) {
    const base = Math.max(1.1, 4.2 - stageIndex * 0.55);
    el.traffic.querySelectorAll(".dot").forEach((dot, i) => {
      const jitter = ((i % 7) / 7) * 0.8;
      dot.style.setProperty("--dur", (base + jitter).toFixed(2) + "s");
    });
  }

  /* ---------- hız bonusu ---------- */
  function bonusInfo() {
    const elapsed = state.active && state.stageStart ? (performance.now() - state.stageStart) / 1000 : 0;
    const left = Math.max(0, BONUS_WINDOW - elapsed);
    const gain = Math.max(0, Math.round(BONUS_MAX * (1 - elapsed / BONUS_WINDOW)));
    return { left, gain, window: BONUS_WINDOW, max: BONUS_MAX };
  }

  function paintBonus() {
    const b = bonusInfo();
    const expired = state.active && b.left <= 0;
    el.bonusFill.style.width = ((b.left / BONUS_WINDOW) * 100).toFixed(1) + "%";
    el.bonusVal.textContent = "+" + b.gain;
    el.bonusTrack.setAttribute("aria-valuenow", String(Math.ceil(b.left)));
    el.bonusWrap.dataset.state = state.active ? (expired ? "expired" : b.left < 8 ? "low" : "live") : "idle";
    if (!state.active) {
      el.bonusNote.textContent = "Her aşama 25 sn · sonra hız bonusu sıfırlanır";
    } else if (expired) {
      el.bonusNote.textContent = "Süre doldu · hız bonusu 0, yalnızca temel puan";
    } else {
      el.bonusNote.textContent = "Kalan " + Math.ceil(b.left) + " sn · hız bonusu +" + b.gain;
    }
  }

  /* ---------- 3D'ye durum gönder ---------- */
  function snapshot() {
    const stage = STAGES[Math.min(state.stage, STAGES.length - 1)];
    return {
      stage: state.stage,
      total: STAGES.length,
      mood: document.body.dataset.mood || "idle",
      lives: state.lives,
      score: state.score,
      streak: state.streak,
      // bitişte de son yük görünsün (0 RPS yalnızca açılışta)
      rps: state.active || state.stage > 0 ? String(stage.value) : "0",
      p99: el.screenP99.textContent,
      error: el.screenErr.textContent,
      unlocked: Array.from(state.revealed),
      edges: state.edges,
      fresh: state.lastFresh,
      bonus: bonusInfo()
    };
  }
  window.ViberSnapshot = snapshot;

  function sync() {
    bus.emit("sync", snapshot());
  }

  /* ---------- HUD ---------- */
  function paintHud(latency) {
    el.statStage.textContent = state.stage + " / " + STAGES.length;
    el.statRps.textContent = state.active ? STAGES[Math.min(state.stage, STAGES.length - 1)].rps : "0 RPS";
    el.statLatency.textContent = latency || "— ms";
    el.statLives.textContent =
      "❤ ".repeat(state.lives).trim() + (state.lives < 3 ? " " + "· ".repeat(3 - state.lives).trim() : "");
    el.statScore.textContent = nf(state.score);
    if (state.streak > 1 && state.active) {
      el.streakPill.hidden = false;
      el.streakPill.textContent = "🔥 seri x" + state.streak + " · +%" + (state.streak - 1) * 50;
    } else {
      el.streakPill.hidden = true;
    }
  }

  function setMood(mood) {
    document.body.dataset.mood = mood;
    sync();
  }

  /* ---------- aşama ---------- */
  function renderStage() {
    const stage = STAGES[state.stage];
    state.answerLocked = false;
    state.stageStart = performance.now();

    el.stageChip.textContent = stage.rps;
    el.stageTitle.textContent = stage.title;
    el.stageDesc.textContent = stage.desc;
    el.stageBn.textContent = stage.bottleneck;

    el.screenRps.textContent = nf(stage.value);
    el.screenP99.textContent = stage.p99bad;
    el.screenErr.textContent = "4.20%";

    paintHud(stage.p99bad);
    paintBonus();
    setTrafficSpeed(state.stage);
    setMood("panic");
    setTimeout(() => {
      if (!state.answerLocked) setMood("idle");
    }, 1600);

    el.options.innerHTML = "";
    stage.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt";
      btn.dataset.id = opt.id;
      btn.innerHTML =
        '<span class="opt-ico">' + opt.icon + "</span>" +
        '<span class="opt-body">' +
        '<span class="opt-title">' + opt.title + "</span>" +
        '<span class="opt-sub">' + opt.sub + "</span>" +
        "</span>";
      btn.addEventListener("click", () => choose(opt, btn));
      el.options.appendChild(btn);
    });

    sync();
  }

  function scoreGain(seconds) {
    const speed = Math.max(0, Math.round(BONUS_MAX * (1 - seconds / BONUS_WINDOW)));
    const base = 100 * (1 + 0.5 * Math.max(0, state.streak - 1));
    return { gain: Math.round(base) + speed, speed, base: Math.round(base) };
  }

  function choose(opt, btn) {
    if (!state.active || state.answerLocked) return;
    state.answerLocked = true;
    const stage = STAGES[state.stage];
    const right = opt.id === stage.correct;
    const seconds = (performance.now() - state.stageStart) / 1000;

    el.options.querySelectorAll(".opt").forEach((b) => (b.disabled = true));
    btn.classList.add(right ? "correct" : "wrong");

    if (right) {
      state.streak += 1;
      const scored = scoreGain(seconds);
      state.score += scored.gain;

      setMood("happy");
      sound.good();
      applyUnlock(stage);
      el.screenP99.textContent = stage.p99good;
      el.screenErr.textContent = "0.00%";
      el.screenRps.textContent = nf(stage.value);
      paintHud(stage.p99good);
      paintBonus();
      sync();

      const reward =
        "+" + scored.gain + " puan · " +
        (state.streak > 1 ? "seri x" + state.streak + " · " : "") +
        (scored.speed > 0 ? "hız bonusu " + scored.speed : "acele etmedin, sağlam karar");
      openSheet("good", "doğru karar", stage.title + " çözüldü", opt.ok, opt.note, "Sonraki aşama", nextStage, reward);
    } else {
      state.lives -= 1;
      state.streak = 0;
      paintHud(stage.p99bad);
      paintBonus();
      el.screenErr.textContent = "18.4%";
      setMood("panic");
      sound.bad();

      if (state.lives <= 0) {
        gameOver(opt);
      } else {
        openSheet("bad", "yanlış seçim", "-1 can", opt.ok, opt.note, "Tekrar dene", retry);
      }
      sync();
    }
  }

  function applyUnlock(stage) {
    const u = stage.unlock || {};
    (u.nodes || []).forEach((id) => {
      if (!state.revealed.has(id)) {
        state.revealed.add(id);
        unlockNode(id, true);
        state.lastFresh = id;
      }
    });
    (u.edges || []).forEach(addEdge);
    if (u.apiSub) setNodeSub("api", u.apiSub);
    setTimeout(() => setMood("idle"), 2200);
  }

  /* ---------- sonuç sayfası ---------- */
  function openSheet(kind, tag, title, text, note, btnText, action, scoreLine) {
    el.sheetCard.className = "sheet-card " + (kind === "good" ? "good" : "bad");
    el.sheetTag.textContent = tag;
    el.sheetTitle.textContent = title;
    el.sheetText.textContent = text;
    el.sheetNote.textContent = note || "";
    el.sheetNote.style.display = note ? "" : "none";
    if (scoreLine) {
      el.sheetScore.textContent = scoreLine;
      el.sheetScore.hidden = false;
    } else {
      el.sheetScore.hidden = true;
    }
    el.sheetBtn.textContent = btnText;
    el.sheet.hidden = false;
    el.sheetBtn.focus({ preventScroll: true });

    el.sheetBtn.onclick = () => {
      el.sheet.hidden = true;
      el.sheetBtn.onclick = null;
      action();
    };
  }

  function retry() {
    state.answerLocked = false;
    const stage = STAGES[state.stage];
    el.options.querySelectorAll(".opt").forEach((b) => {
      b.disabled = false;
      b.classList.remove("wrong", "correct");
    });
    el.screenErr.textContent = "4.20%";
    el.screenP99.textContent = stage.p99bad;
    paintHud(stage.p99bad);
    state.stageStart = performance.now();
    setMood("idle");
    trigger();
  }

  function trigger() {
    const first = el.options.querySelector(".opt");
    if (first) first.focus({ preventScroll: true });
    sync();
  }

  function nextStage() {
    state.stage += 1;
    if (state.stage >= STAGES.length) {
      finish();
      return;
    }
    setMood("idle");
    renderStage();
    trigger();
  }

  function finish() {
    state.active = false;
    state.over = false;
    setMood("happy");
    sound.win();
    paintHud("34 ms");
    el.statRps.textContent = "1M RPS";
    if (state.score > state.best) {
      state.best = state.score;
      store(BEST_KEY, state.best);
    }
    el.bestScore.textContent = nf(state.best);

    el.sheetCard.className = "sheet-card good";
    el.sheetTag.textContent = "kazandın";
    el.sheetTitle.textContent = "1.000.000 RPS'te sistem ayakta";
    el.sheetText.textContent =
      "Mimariyi sıfırdan milyon isteğe taşıdın: dikey ölçekleme, cache, yatay pod'lar ve LB, replica + kuyruk, CDN, sharding + autoscaling. " +
      STAGES.length + " aşamayı " + state.lives + " canla bitirdin.";
    el.sheetNote.textContent = "Interview notu: her adımı ölçerek attın. Doğru cevap tek değildir; bütçe ve darboğaz kararı verir.";
    el.sheetNote.style.display = "";
    el.sheetScore.textContent = "Toplam skor " + nf(state.score) + " · en iyi " + nf(state.best);
    el.sheetScore.hidden = false;
    el.sheetBtn.textContent = "Yeniden oyna";
    el.sheetBtn.onclick = () => {
      el.sheet.hidden = true;
      el.sheetBtn.onclick = null;
      restart();
    };
    el.sheet.hidden = false;
    el.sheetBtn.focus({ preventScroll: true });
    sync();
  }

  function gameOver(opt) {
    state.active = false;
    state.over = true;
    paintBonus();
    setMood("dead");
    if (state.score > state.best) {
      state.best = state.score;
      store(BEST_KEY, state.best);
    }
    el.sheetCard.className = "sheet-card bad";
    el.sheetTag.textContent = "sistem çöktü";
    el.sheetTitle.textContent = "Can kalmadı · 500";
    el.sheetText.textContent =
      opt.ok + " Üçüncü hata affedilmedi: sayfa 500 dönüyor, p99 ölçülemiyor. " +
      "Doğru cevabı görmek için tekrar dene; kalan can sayısı sıfırlandığında mimari baştan kurulur.";
    el.sheetNote.textContent = "Gerçek hayatta da böyle: tek bir yanlış deploy, ayların emeğini bir gecede götürebilir.";
    el.sheetNote.style.display = "";
    el.sheetScore.textContent = "Skor " + nf(state.score) + " · en iyi " + nf(state.best);
    el.sheetScore.hidden = false;
    el.sheetBtn.textContent = "Baştan başla";
    el.sheetBtn.onclick = () => {
      el.sheet.hidden = true;
      el.sheetBtn.onclick = null;
      restart();
    };
    el.sheet.hidden = false;
    el.sheetBtn.focus({ preventScroll: true });
  }

  function restart() {
    state.stage = 0;
    state.lives = 3;
    state.active = true;
    state.over = false;
    state.score = 0;
    state.streak = 0;
    state.revealed = new Set(INITIAL_NODES);
    state.edges = INITIAL_EDGES.map((e) => e.slice());
    state.lastFresh = null;
    el.diagram.querySelectorAll(".node").forEach((n) => {
      n.classList.remove("fresh", "hot");
      if (!INITIAL_NODES.includes(n.dataset.id)) n.classList.add("locked");
    });
    setNodeSub("api", "1 pod");
    drawWires();
    el.sheet.hidden = true;
    el.overlay.hidden = true;
    setMood("idle");
    renderStage();
    trigger();
  }

  /* ---------- başlat ---------- */
  function start() {
    sound.init();
    if (sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume();
    el.overlay.hidden = true;
    state.active = true;
    state.over = false;
    renderStage();
    trigger();
  }

  /* ---------- olaylar ---------- */
  el.startBtn.addEventListener("click", start);

  document.addEventListener("keydown", (e) => {
    if (!state.active || state.answerLocked) {
      if (e.key === "Enter" && !el.sheet.hidden) {
        e.preventDefault();
        el.sheetBtn.click();
      }
      if (e.key.toLowerCase() === "r" && state.over) restart();
      return;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) {
      const btns = el.options.querySelectorAll(".opt");
      if (btns[n - 1]) btns[n - 1].click();
    }
  });

  /* sahne paralaksı (2D yedek sahne için) */
  const hero = document.querySelector(".hero");
  const room = document.querySelector(".room");
  room.addEventListener("pointermove", (e) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.body.classList.contains("has-3d")) return;
    const r = room.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5;
    const dy = (e.clientY - r.top) / r.height - 0.5;
    if (hero) hero.style.transform = "translateX(-50%) translate(" + dx * 14 + "px," + dy * 8 + "px)";
  });
  room.addEventListener("pointerleave", () => {
    if (hero) hero.style.transform = "";
  });

  /* 3D sahne hazır olduğunda rozeti kapat */
  function hideBadge() {
    if (el.sceneBadge) el.sceneBadge.hidden = true;
  }
  if (window.ViberScene) hideBadge();
  else {
    const timer = setInterval(() => {
      if (document.body.classList.contains("has-3d") || window.ViberScene) {
        hideBadge();
        clearInterval(timer);
      }
    }, 400);
    setTimeout(() => {
      if (el.sceneBadge && !document.body.classList.contains("has-3d")) {
        el.sceneBadge.textContent = "2D yedek mod · WebGL yok";
        setTimeout(hideBadge, 4000);
      }
    }, 4500);
  }

  /* ---------- açılış ---------- */
  // süre çubuğu: paneli ve monitörü 100 ms'de bir tazele
  setInterval(() => {
    if (!state.active) return;
    paintBonus();
    bus.emit("bonus", bonusInfo());
  }, 100);

  buildDiagram();
  paintHud("— ms");
  paintBonus();
  paintSound();
  el.bestScore.textContent = nf(state.best);
  el.statStage.textContent = "0 / " + STAGES.length;
  sync();
})();
