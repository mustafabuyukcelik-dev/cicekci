# Çiçekçi Dükkanı

Tamamen kodla, nokta nokta çizilen çiçeklerle açılan bir çiçekçi sitesi (Vite + saf JS).

```sh
npm install
npm run dev      # http://localhost:5173 (+ aynı Wi-Fi'deki telefonlar için Network adresi)
npm run build    # dist/ klasörüne üretim çıktısı
```

- `src/flowers/*.js` — her çiçeğin kendi modülü. Kod panelinde gösterilen metin bu dosyaların kendisidir (`?raw` import).
- `src/engine/` — nokta bulutu kurucu (`kit.js`), CPU hücre rasterlayıcı (`raster.js`), WebGL2 karakter/parlama/tarama çizgisi birleştirici (`gpu.js`), zaman çizelgesi (`stage.js`).
- Hata ayıklama: `?f=sakura&t=8&hold` → belirli çiçeği, belirli saniyeden başlatır ve otomatik geçişi durdurur.
- `tools/shoot.mjs` — sistemdeki Chrome ile ekran görüntüsü alır (dev sunucusu açıkken).

## Telefonda

- `npm run dev` sunucuyu ağa açar (`vite --host`); terminalde yazan **Network** adresini telefondan açın. Windows Güvenlik Duvarı sorarsa "Özel ağlar" için izin verin.
- Vitrinde sola/sağa kaydırma çiçeği değiştirir, dokunmak durdurur/devam ettirir (klavyede ← → ve boşluk).
- Telefonlarda piksel oranı 1.5 ile sınırlı; kareler yavaşlarsa hücreler otomatik büyür. Vitrin ekranda değilken veya sekme gizliyken çizim durur.
- Ana ekrana eklenebilir (manifest + simgeler `public/` içinde).
- `node tools/mobile.mjs` — 360x780, 390x844, 430x932 ve 844x390 boyutlarında ekran görüntüsü + taşma/çakışma/dokunma testleri (`shots/mobil/`).
