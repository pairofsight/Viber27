# Viber 2027 · TODO

## Tamamlandı

- [x] Vite + TypeScript + Three.js uygulama iskeletine taşıma
- [x] DOM'dan bağımsız, sabit zaman adımlı kapasite/akış simülasyonu
- [x] 6 mimari katman ve 8 aşama için başarı/başarısızlık regresyon testleri
- [x] Prosedürel 3B karakter, katmanlar, servis düğümleri ve trafik efektleri
- [x] Fare/dokunmatik sürükle-bırak, bağlantı çizme ve düğüm ölçekleme
- [x] Mobil yerleşim, güvenli alanlar ve hareket azaltma tercihi
- [x] Portre ekranda altı mimari katman arasında bağlantı kurmaya yetecek kamera kadrajı
- [x] Three.js yükleme hatası için görünür geri bildirim
- [x] Düğüm denetçisine iki dokunuşla bağlantı kurma akışı ve geniş dokunma hedefleri ekleme
- [x] Mühendis avatarını saç, yüz profili, kulaklık, kapüşonlu üst ve eklemli kollarla yenileme
- [x] Mimari katman başlıklarını daha büyük, kontrastlı ve uzun etiketlerde sığacak hale getirme
- [x] Servis paleti ile görev penceresine erişilebilir aç/kapa kontrolleri ekleme
- [x] Trafik parçacıklarına yumuşak iz, hız ve yük rengi ekleme
- [x] Trafik efektleri için hareket ve boş bağlantı testleri ekleme
- [x] Masaüstü ve mobil tarayıcıda bağlantı, panel ve yerleşim akışlarını doğrulama

## Sonraki işler

### P1 · Oynanış ve erişilebilirlik

- [ ] Yanlış topolojide darboğazı vurgula; düğüm başına kuyruk ve gecikme
  görünümünü açıklayıcı hale getir.
- [ ] Klavye ile düğüm seçme, yerleştirme ve bağlantı kurma akışlarını ekle.
- [ ] Mobilde render kalitesi ve 30 FPS güç tasarrufu seçeneği sun.
- [ ] Aşama başlangıcında ve sonuç ekranında odak yönetimini tamamla.

### P2 · İçerik ve tekrar oynanabilirlik

- [ ] Serbest mod ve alternatif mimari hedefleri ekle.
- [ ] Tutarlı hash, circuit breaker ve CAP trade-off'ları için etkileşimli
  açıklamaları derinleştir.
- [ ] Yerel en iyi skorlar ve paylaşılabilir tur özeti ekle.
- [ ] `?seed=` ile tekrarlanabilir trafik ve aşama varyasyonları ekle.

### P3 · Görsel kalite ve dağıtım

- [ ] Gerçek cihazlarda mobil/WebGL performans ve görsel QA yap.
- [ ] GitHub Pages dağıtım iş akışı ekle.
- [ ] Performans profili ve bellek temizliği testlerini ekle.

## Avatar araştırması

- [Quaternius Asset License](https://quaternius.com/license.html) oyunlara ve uygulamalara ticari
  kullanım izni veriyor; tek başına varlık olarak yeniden dağıtımı yasaklıyor. Bu projeye uygun,
  oturur pozda ve kulaklıklı bir profil doğrulanamadığı için harici model eklenmedi.
- Sahnedeki avatar Three.js ile üretilmeye devam ediyor; bu sayede oyun çevrimdışı çalışabiliyor ve
  uzak model yükleme hatasına bağımlı olmuyor.
