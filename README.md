# Çiçekçi Dükkanı

Tamamen kodla çizilen çiçeklerden oluşan tam ekran bir galeri (Vite + saf JS).
Yalnızca görsel amaçlıdır: tek ekran, sayfa kaydırması yok.

```sh
npm install
npm run dev      # http://localhost:5173 (+ aynı Wi-Fi'deki telefonlar için Network adresi)
npm run build    # dist/ klasörüne üretim çıktısı
```

- `src/flowers/*.js` — her çiçeğin kendi modülü. Kod panelinde gösterilen metin bu dosyaların kendisidir (`?raw` import).
- `src/render/` — çizim motoru (saf WebGL2, kütüphane yok):
  - `scene.js` her yaprağı bir yüzey fonksiyonundan, açılma aşamalarıyla birlikte ağ örgüsüne çevirir;
  - `renderer.js` + `glsl.js` yumuşak gölge, pişirilmiş ortam ışığı, cam ve tül, su yansıması, bulanık uzak katman, HDR ışıma ve karakter hücresi geçişlerini yapar;
  - `show.js` zaman çizelgesi, kamera, sıradaki çiçeği arka planda hazırlama ve hız ayarıdır;
  - `parts.js` fiyonk, yaprak ve dolgu çiçekleri; `text.js` yazıdan kurulan sahneler (kalp) içindir.
- Hata ayıklama: `?f=opal&hold` → belirli çiçekle başlar, otomatik geçişi durdurur; `?raw` → hücre dokusu olmadan ham görüntü; `?still` → hareketsiz.
- Dev sunucusu açıkken: `tools/shoot.mjs` ekran görüntüsü, `tools/lab.mjs` tek çiçek (`lab.html`), `tools/sizes.mjs` on iki çiçek × bütün ekran boyutları (taşma, çakışma, kenar payı), `tools/memory.mjs` otomatik döngüde GPU belleği, `tools/stills.mjs` seçici küçük resimleri ve WebGL2'siz cihaz resimleri (`public/thumbs`, `public/stills`), `tools/fps.mjs` kare süresi, `tools/check.mjs` davranış denetimleri. Bir çiçek değişince `stills.mjs` yeniden çalıştırılmalı.

## Telefonda

- `npm run dev` sunucuyu ağa açar (`vite --host`); terminalde yazan **Network** adresini telefondan açın. Windows Güvenlik Duvarı sorarsa "Özel ağlar" için izin verin.
- Vitrinde sola/sağa kaydırma çiçeği değiştirir, dokunmak durdurur/devam ettirir (klavyede ← → ve boşluk).
- 3B sahne en çok 2 piksel oranıyla çizilir; cihaz yavaşsa iç çözünürlük ve gölge kalitesi düşer, hücreler büyümez. Duraklatıldığında veya sekme gizliyken çizim durur.
- Ana ekrana eklenebilir (manifest + simgeler `public/` içinde).
- `node tools/mobile.mjs [390x844 …]` — 360x780, 390x844, 430x932 ve 844x390 (veya verilen) boyutlarda ekran görüntüsü + taşma/kaydırma/çakışma/dokunma testleri (`shots/mobil/`).
- `node tools/brand.mjs [sol] [sağ]` — logo işaretinden (`src/ui/mark.js`) favicon, uygulama simgeleri ve 1200x630 paylaşım görselini (`public/og.png`) yeniden üretir (dev sunucusu açıkken).

## Yayınlama (GitHub Pages)

Site, GitHub Pages'e hazır: `.github/workflows/deploy.yml` her `main` gönderiminde siteyi derler ve yayınlar.
Hem proje sayfası (`https://<kullanıcı>.github.io/<repo>/`) hem kök adres (`https://<kullanıcı>.github.io/`) çalışır;
doğru yol iş akışında otomatik ayarlanır.

1. **Depo oluşturun:** github.com → sağ üstte **+** → **New repository**. Bir ad verin (ör. `cicekci`), *Public* seçin,
   README/.gitignore **eklemeden** oluşturun.
2. **Kodu gönderin** (proje klasöründe, bir kez):
   ```sh
   git branch -M main
   git remote add origin https://github.com/<kullanıcı>/<repo>.git
   git push -u origin main
   ```
3. **Pages'i açın:** depoda **Settings → Pages → Build and deployment → Source: GitHub Actions** seçin.
4. **Bekleyin:** **Actions** sekmesinde "GitHub Pages" işi 1–2 dakikada yeşil olur. Adres, işin
   *deploy* adımında ve Settings → Pages sayfasında görünür.
5. Sonraki her `git push` siteyi otomatik günceller. İş elle de çalıştırılabilir: Actions → GitHub Pages → **Run workflow**.

Notlar:

- **Kendi alan adınız** varsa Settings → Pages → *Custom domain* alanına yazın; iş akışı yolu `/` olarak ayarlar.
- **Yerelde deneme:** `npm run build && npm run preview` → http://localhost:4173.
  Alt klasördeki hali denemek için (önizleme de aynı değişkeni okur) → http://localhost:4173/cicekci/:
  - PowerShell: `$env:BASE_PATH='/cicekci/'; npm run build; npm run preview`
  - Git Bash: `export MSYS_NO_PATHCONV=1 BASE_PATH=/cicekci/ && npm run build && npm run preview`
    (`MSYS_NO_PATHCONV` olmadan Git Bash `/cicekci/` yolunu Windows yoluna çevirir.)
- `BASE_PATH` verilmezse çıktı göreli yollarla (`./`) üretilir; `dist/` klasörü herhangi bir sunucuya veya alt klasöre kopyalanabilir.
- `SITE_URL` (iş akışı otomatik verir) paylaşım etiketlerini (Open Graph / WhatsApp / X önizlemesi) tam adrese çevirir.
- Tek sayfalık site: bilinmeyen adresler `404.html` üzerinden yine ana sayfayı açar.
