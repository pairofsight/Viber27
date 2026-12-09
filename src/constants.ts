import type { NodeTypeDef, NodeTypeId, Stage } from './types.ts';

export const LX = [80, 240, 400, 560, 720, 880];
export const LN = ['Kullanıcı', 'Edge', 'Gateway', 'Compute', 'Cache · Kuyruk · CB', 'Veri'];

/** which of the 6 layers each node type belongs to */
export const LY: Record<NodeTypeId, number> = {
  client: 0, cdn: 1, rl: 1, lb: 2, api: 3, redis: 4, kafka: 4, ch: 4, cb: 4, db: 5, rep: 5,
};

/** stage index (0-based) at which each non-starting node type unlocks in the palette */
export const UN: Record<Exclude<NodeTypeId, 'client'>, number> = {
  api: 0, db: 0, redis: 1, lb: 2, rep: 2, rl: 3, kafka: 4, ch: 5, cb: 6, cdn: 7,
};

export const TY: Record<NodeTypeId, NodeTypeDef> = {
  client: { n: 'Kullanıcılar', e: '👥', c: '#6366f1', cost: 0 },
  cdn: { n: 'CDN', e: '🌍', c: '#7c3aed', cost: 250 },
  rl: { n: 'Rate Limiter', e: '🚦', c: '#be185d', cost: 150 },
  lb: { n: 'Load Balancer', e: '⚖️', c: '#0369a1', cost: 120, cap: 6e5 },
  api: { n: 'API Servisi', e: '🧩', c: '#047857', cost: 100, cap: 3000, sc: 1 },
  redis: { n: 'Redis Cache', e: '⚡', c: '#b91c1c', cost: 150, cap: 5e4, sc: 1 },
  kafka: { n: 'Kafka', e: '📨', c: '#a16207', cost: 200, cap: 8000, sc: 1 },
  db: { n: 'Postgres', e: '🛢️', c: '#334155', cost: 300, cap: 4000, sc: 1 },
  rep: { n: 'Read Replica', e: '📚', c: '#475569', cost: 250, cap: 4000, sc: 1 },
  ch: { n: 'Consistent Hash', e: '🔁', c: '#0f766e', cost: 180 },
  cb: { n: 'Circuit Breaker', e: '🔌', c: '#b45309', cost: 120 },
};

export const ST: Stage[] = [
  { c: 'Sabah trafiği', t: '3.500 RPS: tek API yetmiyor', p: 'Client → API → Postgres zincirini çiz. Tek API 3.000 RPS taşır. API’yi dikey büyüt (⬆) ya da k’yi artır (+).', r: 3500, rd: .8, B: 700, h: 'Seçili API düğümünde ⬆ düğmesine bas.', l: 'Dikey ölçek hızlıdır ama tavanı ve tek hata noktası vardır. Yatay ölçek esneklik sağlar.' },
  { c: 'Okuma dalgası', t: '9.000 RPS: DB okumada boğuluyor', p: 'Okumaların %90’ı. API → Redis → Postgres yolunu kur. Redis sık okunan veriyi RAM’den verir.', r: 9000, rd: .9, B: 1100, h: 'API ile Postgres arasına Redis koy.', l: 'Cache-aside: önce cache, miss olursa DB. Bedeli: bayat veri ve invalidation.' },
  { c: 'Sharding', t: '30.000 RPS: yazmalar DB’yi eziyor', p: 'Yazma yükü tek primary’nin kapasitesini aşıyor. Postgres’i k=3 yap (shard) ya da okumaları Read Replica’ya taşı.', r: 30000, rd: .85, B: 2300, h: 'Postgres’te + ile k=3’e çık.', l: 'Sharding yazmayı böler. Bedel: join zorluğu, hot key ve yeniden dengeleme.' },
  { c: 'Bot saldırısı', t: '24.000 RPS, %40 bot', p: 'Botlar API ve DB’yi boşuna meşgul ediyor. Rate Limiter’ı API’den önce koy.', r: 24000, rd: .8, b: .4, B: 1600, h: 'Client → Rate Limiter → API zincirini dene.', l: 'Token bucket / sliding window ile kötü trafik erken reddedilir; 429 döner.' },
  { c: 'Yazma sıçraması', t: 'Her 14 saniyede 6 saniye 2× trafik', p: 'Yazma ani artınca DB çöküyor. Kafka yazmaları tamponlar, DB’yi kontrollü tüketir. Süre boyunca başarıyı sürdür.', r: 12000, rd: .4, sp: 2, B: 2100, sec: 24, h: 'API → Kafka → Postgres. Redis okumaları DB’den uzak tutar.', l: 'Kuyruk spike’ı emer. Sürekli fazla yük yine kuyruğu doldurur; tüketici kapasitesi şart.' },
  { c: 'Hot shard', t: '30.000 RPS: bazı shard’lar aşırı yüklü', p: 'Yük shard’lara eşit dağılmıyor; en yoğun shard %80 fazla trafik alıyor. Postgres’in önüne bir Consistent Hash yönlendiricisi koy (API → Consistent Hash → Postgres).', r: 30000, rd: .85, skew: 1.8, B: 2400, h: 'API → Redis, API → Consistent Hash → Postgres (k=3).', l: 'Consistent hashing, anahtarları sanal düğümlerle halkada dengeli dağıtır; shard eklenince az anahtar taşınır.' },
  { c: 'Circuit breaker', t: '8.000 RPS: DB periyodik olarak yavaşlıyor', p: 'Her 14 saniyede 5 saniye boyunca Postgres kapasitesi %75 düşüyor. API ile DB arasına Circuit Breaker koy: bozulunca hızlı fallback ver, DB’yi koru.', r: 8000, rd: .5, deg: .25, B: 1400, sec: 20, h: 'API → Circuit Breaker → Postgres (k=2).', l: 'Circuit breaker çöken bağımlılığa istek göndermeyi keser (open), fallback döner ve cascading failure’ı önler.' },
  { c: 'Final: 1M RPS', t: '1.000.000 RPS: tam ölçek', p: 'Statik içerik CDN’de, botlar Rate Limiter’da, okumalar Redis’te, yazmalar Kafka ve shard’lı DB’de. Bütçe 40.000.', r: 1e6, rd: .9, b: .1, s: .4, B: 40000, h: 'CDN → Rate Limiter → API (⬆ + 5×+10), Redis (+10), Kafka (+10), Postgres (⬆ + 9×+1).', l: 'Tebrikler! Her katman bir kapasite sorununu çözdü. Gerçek sistemlerde de bütçe ve karmaşıklık aynı trade-off.' },
];
