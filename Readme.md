# Viber 2027 · System Design Arena

![Viber27](banner.svg)

Kod yazmadan mimari karar verdiğin, üçüncü şahıs bakışlı bir system design oyunu.
Bir mühendisin omzunun arkasından izliyorsun: önünde prod mimarisinin ekranı, altında seçenekler.
Her aşamada trafik artar, bir darboğaz çıkar ve dört seçenekten birini seçersin.

**0 RPS → 1.000.000 RPS · 6 aşama · 3 can**

## Nasıl oynanır

`index.html` dosyasını tarayıcıda aç. Kurulum, build ve bağımlılık yok.

- Her aşamada bir darboğaz açıklanır; dört seçenekten doğru olanı seç.
- Doğru seçim ekrandaki mimariye yeni bir parça ekler ve aşama ilerler.
- Yanlış seçim 1 can götürür, nedenini açıklar; aynı aşamayı tekrar denersin.
- 3 can biterse sistem çöker.
- Klavye ile de oynanır: `1`–`4` seçenek, `Enter` devam.

## Aşamalar

| # | Yük | Darboğaz | Doğru karar |
|---|-----|----------|-------------|
| 1 | 1K RPS | API CPU %95 | Dikey ölçekleme |
| 2 | 10K RPS | Aynı veri binlerce kez okunuyor | Redis cache |
| 3 | 100K RPS | Tek pod tavanı | Load balancer + yatay pod |
| 4 | 250K RPS | Okuma yükü + bloklu yazma | Read replica + Kafka kuyruğu |
| 5 | 600K RPS | 5 kıtadan aynı statik dosyalar | CDN + edge cache |
| 6 | 1M RPS | Hot shard + sabit kapasite | Sharding + autoscaling |

Her doğru kararın yanında kısa bir mülakat notu çıkar (cache-aside, okuma/yazma ayrımı, shard key seçimi…).

## Dosyalar

```
index.html      sahne, HUD, panel, başlangıç/bitiş ekranları
styles.css      neon cam arayüz, oda sahnesi, karakter ve düğüm animasyonları
game.js         aşamalar, darboğazlar, mimari düğümleri ve oyun akışı
banner.svg      README görseli
docs/PROMPT_PLAN.md   plan, prompt zinciri ve yol haritası
```

## Teknik notlar

- Tek sayfa, sıfır bağımlılık; `file://` ile de çalışır.
- Mimari ekranındaki düğümler, bağlantılar ve trafik akışı CSS ile çizilir.
- `prefers-reduced-motion` tercihine saygı duyar; mobilde sahne yüksekliği ve yazı boyutları küçülür.
- Sistem tasarımı notları [system-design-primer](https://github.com/donnemartin/system-design-primer) konularına dayanır.

## Yol haritası

Ayrıntılar `docs/PROMPT_PLAN.md` içinde: aşama başına serbest mimari kurma, gerçek trafik simülasyonu,
ses efektleri, skor tablosu ve Vite + TypeScript'e taşıma.
