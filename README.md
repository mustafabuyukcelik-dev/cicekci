# Çiçekçi Dükkanı

Tamamen kodla, nokta nokta çizilen çiçeklerle açılan bir çiçekçi sitesi (Vite + saf JS).

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörüne üretim çıktısı
```

- `src/flowers/*.js` — her çiçeğin kendi modülü. Kod panelinde gösterilen metin bu dosyaların kendisidir (`?raw` import).
- `src/engine/` — nokta bulutu kurucu (`kit.js`), CPU hücre rasterlayıcı (`raster.js`), WebGL2 karakter/parlama/tarama çizgisi birleştirici (`gpu.js`), zaman çizelgesi (`stage.js`).
- Hata ayıklama: `?f=sakura&t=8&hold` → belirli çiçeği, belirli saniyeden başlatır ve otomatik geçişi durdurur.
- `tools/shoot.mjs` — sistemdeki Chrome ile ekran görüntüsü alır (dev sunucusu açıkken).
