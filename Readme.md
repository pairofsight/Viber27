![Viber27](banner.svg)

# Viber 2027 · System Design Arena

Üçüncü şahıs 3D sahnede geçen bir **system design interview oyunu**. Arkadan gördüğün
mühendisin omzundan monitöre bakıyorsun: sıfırdan başlayan bir prod mimarisini
**0 → 1M RPS**'e taşıyorsun. Her aşamada trafik artar, yeni bir darboğaz çıkar ve
dört karardan birini verirsin.

Doğru karar ekrandaki mimariye yeni bir düğüm ekler; yanlış karar bir can götürür ve
neden yanlış olduğunu açıklar. Üç can biterse sistem çöker.

## Oynanış

| Aşama | Yük | Darboğaz | Doğru karar |
| ----- | --- | -------- | ----------- |
| 1 | 1K RPS | Tek API, CPU %95 | Dikey ölçekleme |
| 2 | 10K RPS | Tekrarlı okuma | Redis cache |
| 3 | 100K RPS | Tek pod tavanı | Load balancer + yatay pod |
| 4 | 250K RPS | Okuma/yazma ayrımı | Read replica + Kafka |
| 5 | 600K RPS | Kıtalar arası gecikme | CDN + edge cache |
| 6 | 1M RPS | Sıcak shard | Sharding + autoscaling |

- **Can:** 3. Yanlışta aynı aşamayı tekrar denersin.
- **Skor:** doğru karar 100 puan; hızlı cevap +60'a kadar hız bonusu, üst üste doğru
  cevap serisi +%50'lik çarpan ekler. En iyi skor tarayıcıda saklanır.
- **Klavye:** `1`–`4` seçim, `Enter` devam, oyun bittiğinde `R` yeniden başlat.
- **Ses:** WebAudio ile üretilir, sağ üstteki düğmeyle kapatılır.

## 3D sahne

- **Three.js** ile prosedürel oda: masa, monitör, klavye, kupa, koltuk, neon ışıklar.
- Monitör ekranı bir **canvas dokusu**: canlı mimari, trafik hatları ve metrikler.
  Doğru kararda yeni düğüm ekranda yeşil vurguyla belirir.
- Trafik noktaları ekranın önünde 3B akar; yük arttıkça hızlanır.
- Karakterin ruh hâli: `idle` nefes, `panic` titreme + ter, `happy` kollar yukarı,
  `dead` öne çökme. Kamera hafif paralaks yapar.
- Sahne yüklenemezse (WebGL yok, CDN kapalı) **2D yedek sahne** devreye girer ve
  oyun aynen oynanır.
- Düşük FPS'te pixel ratio düşer, gölgeler kapanır; `prefers-reduced-motion`
  açıksa titreme ve paralaks devre dışı kalır.

## Dosyalar

```
index.html      sahne, HUD, karar paneli, başlangıç ve sonuç ekranları
styles.css      tema, cam paneller, 2D yedek sahne, animasyonlar
scene3d.css     3D tuval + HUD ekleri (styles.css'in üzerine ince katman)
game.js         oyun mantığı: aşamalar, skor, ses, klavye, sonuç ekranları
scene3d.js      Three.js sahnesi, monitör dokusu, karakter animasyonları
docs/TODO.md    öncelikli yol haritası ve bilinen sınırlar
docs/PROMPT_PLAN.md  ürün kararları ve aşama tasarımı
banner.svg      README görseli
```

## Çalıştırma

Build yok, kurulum yok. Depoyu klonlayıp `index.html`'i açabilirsin; modül ve doku
yüklemesi için basit bir sunucu daha rahat olur:

```bash
python3 -m http.server 3000
# http://localhost:3000
```

## Teknik notlar

- Oyun mantığı DOM'da; 3D sahne `ViberBus` üzerinden `sync` olayı ile beslenir.
  `window.ViberSnapshot()` mevcut durumu döndürür, sahne açılırken kendini bu
  snapshot ile eşitler.
- Tek harici bağımlılık Three.js (CDN, ES module). Tamamen çevrimdışı kullanım için
  `three.module.js` dosyasını `vendor/` altına alıp import yolunu değiştirmek yeterli.
- Erişilebilirlik: klavyeyle tam oynanış, `aria-live` panel, odak yönetimi,
  sonuç ekranı `role="dialog"`.
- Test: `node --check` ile sözdizimi, gerçek tarayıcıda uçtan uca oynanış
  (6 aşama, oyun sonu, yeniden başlatma, mobil ve 2D yedek mod).

Yol haritası: [docs/TODO.md](docs/TODO.md)
