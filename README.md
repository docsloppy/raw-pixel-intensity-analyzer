# RAW Pixel Intensity Analyzer — v0.2

A browser-based measurement tool for an IB Physics experiment on **exposure time versus RAW sensor signal**. The first known working example is a Sony α7 V (ILCE-7M5) `.ARW` file. The screenshot of the v0.1 prototype confirmed that this camera file was decoded in Chrome and yielded RAW measurements.

> **This project is a real web application, not a standalone HTML file.** It contains JavaScript, a Web Worker, and a LibRaw WebAssembly decoder. GitHub Actions builds and deploys it automatically.

## Publish online — no local Node.js required

See [DEPLOY_GITHUB_PAGES.md](DEPLOY_GITHUB_PAGES.md) for the complete Windows / GitHub Desktop walkthrough. The recommended permanent URL is `https://raw.fizxtchr.com/` (a suggested subdomain; it is not live until you connect it).

1. Create a **public** repository called `raw-pixel-intensity-analyzer` on GitHub.
2. Clone it using GitHub Desktop.
3. Copy **the contents of this project folder** into the root of that cloned repository. Do not omit `.github/workflows/deploy.yml`.
4. In GitHub, choose **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Commit and push the files. The included workflow builds and publishes the app. Check **Actions** for the result.
6. Test it at `https://YOUR-USERNAME.github.io/raw-pixel-intensity-analyzer/`.
7. Once it works, configure `raw.fizxtchr.com` as a custom domain in GitHub Pages and create a DNS `CNAME` for `raw` to `YOUR-USERNAME.github.io`.

The Vite build uses **relative asset paths** so both the `github.io/repository/` URL and the custom domain can load JavaScript, WebAssembly and Worker files.

## Improvements in v0.2

- Fixed the hidden/display CSS collision that left the **“Decoding RAW image…” placeholder** visible after preview decoding.
- Corrected shutter metadata display so `0.039999999105` is shown/exported as **0.04** seconds, avoiding numerical presentation artifacts for reciprocal shutter speeds.
- Added **Clear photos** and an imported-photo count.
- Added simple experimental-control warnings if batch files have inconsistent camera, ISO, aperture or dimensions, or if the chosen region has near-saturated photosites.
- Included an automatic **GitHub Pages deployment workflow** and a deployment guide.
- Nine numerical unit tests pass. The complete hosted build has **not yet been tested from this environment**; the original v0.1 build was successfully run by the user locally against the Sony `.ARW` image.

## Student workflow

1. Choose several Sony `.ARW` photographs of a **fixed scene**, captured at different shutter speeds and constant ISO, aperture, lighting, and camera position.
2. Draw a rectangle over an even, unsaturated region of the displayed grayscale preview.
3. Keep **Green photosites** selected. The same fractional rectangle is used across all imported images.
4. Click **Analyze all photographs**.
5. Export CSV or copy the table. Plot **black-level-corrected mean sensor value (DN)** against **exposure time (s)** in your own spreadsheet or graphing tool.

The measurement uses the **undemosaiced original sensor mosaic**. The grayscale preview is *display-only* and can be gamma-adjusted without changing the measurements. The app does **not** calculate a regression line, best-fit gradient, or gradient uncertainty.

Images are decoded locally in the browser; photographs are **not uploaded to a website or server**.

## Local development

Requires Node.js and npm. Open a command prompt or PowerShell within this directory.

```powershell
npm.cmd install
npm.cmd run dev
```

Vite prints a local URL, typically `http://localhost:5173/`.

```powershell
npm.cmd test
npm.cmd run build
```

`npm.cmd` avoids a common Windows PowerShell restriction on the `npm.ps1` script. GitHub Actions performs the equivalent build automatically when you push changes, so you do **not** need to run these commands just to publish.

## Scientific notes

- Data are **digital numbers (DN)**, not lux. Black-level-corrected RAW DN should approximately increase linearly with exposure time until saturation, provided experimental conditions remain stable.
- Camera-side RAW processing may still exist. Decoding does not prove absolute sensor linearity.
- The default **Green photosites** setting avoids mixing photosites with different spectral responses; both green sites of a 2×2 Bayer pattern are included.
- ISO, aperture, illumination, and subject must remain fixed. Choose a region away from blown highlights, dark sensor offsets and lighting flicker artifacts.
- Identical composition matters: normalized rectangle coordinates are not an image-registration algorithm.
- The `near saturation` check is indicative, not a scientifically calibrated clipping threshold.
- Black levels are taken from LibRaw's camera metadata. Independent cross-checks are recommended before final IA analysis.

## Project files

| File | Purpose |
|---|---|
| `index.html` | App interface |
| `src/styles.css` | Responsive layout and hidden-state fix |
| `src/main.js` | UI, drag-drop, region selection, CSV export |
| `src/worker.js` | Off-main-thread Sony RAW decoding via LibRaw WASM |
| `src/analysis.js` | Sensor measurements and preview generation |
| `src/exposure.js` | Shutter-time normalization |
| `vite.config.js` | Portable relative build paths |
| `.github/workflows/deploy.yml` | Build/test/deploy to GitHub Pages |
| `tests/` | Measurement and shutter-time unit tests |

## Third-party components

- `@colorhythm/libraw-wasm` supplies the browser decoder, built from LibRaw. Its dependencies have their own license terms; retain the applicable attributions when republishing. [Project repository](https://github.com/colorhythm/libraw-wasm).
- [Vite](https://vite.dev/) bundles the JavaScript, Worker and WebAssembly assets.
