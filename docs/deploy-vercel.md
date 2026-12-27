# Deploying PPF2GO to Vercel

The site is a **static export** (`output: 'export'` in `next.config.mjs`). `npm run build` writes plain HTML, JS, CSS and media to `out/`. There is no server code, no API route, no database and no login.

## 1. Project settings

`vercel.json` already sets these. Check that the dashboard does not override them:

| Setting | Value |
|---|---|
| Framework preset | Other (set to `null` in `vercel.json`: the site is a static export, so Vercel serves `out/` as plain files) |
| Build command | `npm run build` |
| Output directory | `out` |
| Install command | default (`npm install`) |
| Node.js version | 20.x or newer |

Deploy with Git integration: push to the connected repo, and Vercel builds every push. Every branch gets its own preview URL. Use one to test before you promote a build to production.

## 2. Environment variables

Set these under *Project → Settings → Environment Variables*. See `.env.example`.

- `NEXT_PUBLIC_WHATSAPP`: the WhatsApp number for quote requests, digits only with the country code, e.g. `923001234567`. If it is empty, the quote form shows only "Copy request".
- `NEXT_PUBLIC_PPF2GO_MEDIA_ORIGIN` / `PPF2GO_SITE_ORIGIN`: optional. They are only for the external 4K media CDN (see `docs/MEDIA-LAUNCH.md`). Leave them empty to serve all media from the site itself.

`NEXT_PUBLIC_*` values are built into the JavaScript. Changing one needs a **redeploy**. Never put secrets in them.

## 3. Why there is no JWT or auth

JWT and sessions protect logged-in users and private APIs. This site has neither. Every file is public, and the quote form only builds a WhatsApp link in the browser. No user data reaches a server we run. Adding auth would add attack surface with nothing to protect. Revisit this only if you add a backend (bookings, admin panel, payments).

## 4. How scaling works

Vercel serves the `out/` files from its global edge network (CDN). Each visitor is served by a nearby edge location, and those locations cache the files. Traffic spikes spread out automatically. There is no origin server to overload, so there is nothing to load-balance, autoscale or isolate. What does matter:

- **Bandwidth.** The 3D models (0.3–4 MB) and videos are the bulk of the transfer. Watch *Usage → Bandwidth* and your plan limits.
- **Caching** (from `vercel.json`):
  - `/_next/static/*`: content-hashed names, so `max-age=1 year, immutable`.
  - `/models`, `/draco`, `/studio`, `/process`, `/clips`, `/turn`, `/brand`, and any `.webp/.mp4/.jpg/.png/.pdf`: names are **not** hashed, so the cache is `max-age=7 days, stale-while-revalidate=1 day`. Vercel purges its edge cache on every deploy, but **browsers** can keep an old file for up to 7 days. When you replace a model or video with different content, give it a new file name (e.g. `ford-mustang-gt500-v2.glb`) and update the reference.
  - HTML, and everything else: `max-age=0, must-revalidate`, so a new deploy shows up immediately.
  - `media-cache.js` (service worker) and `native-scroll-worker.js`: never cached long.
- **Service worker** (`public/media-cache.js`): it caches only the scroll frames in `/studio/playback-v4/*.webp` (cache-first, at most 120 items). It does not cache models, videos or HTML. If you re-render those frames, put them in a new folder (`playback-v5`) and update `cacheName`, `mediaPath` and the app code. The worker deletes old `ppf2go-playback-*` caches when it activates.

## 5. Security headers

These apply to all routes: HSTS (2 years, subdomains), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off camera, microphone, geolocation, payment and USB, and `X-Frame-Options: SAMEORIGIN`.

The Content Security Policy is sent as **`Content-Security-Policy-Report-Only`**: violations show up in the browser console, but nothing is blocked. After a deploy, check the console on `/` and `/services/`. If there are no CSP warnings, rename the header to `Content-Security-Policy` to enforce it. The policy allows inline scripts (the theme/intro script in `layout.tsx`), `'wasm-unsafe-eval'` and `blob:` workers (Draco decoder, three.js), and `https:` media/connect (for an optional external media CDN). Once the media origin is final, you can narrow `https:` to that origin.

Do not add `preload` to HSTS unless every subdomain serves HTTPS permanently.

## 6. Checks after a deploy

```bash
curl -I https://<your-domain>/                                # HTML: max-age=0, security headers
curl -I https://<your-domain>/_next/static/chunks/<any>.js    # immutable
curl -I https://<your-domain>/models/ford-mustang-gt500.glb   # model/gltf-binary, max-age=604800
curl -I https://<your-domain>/draco/draco_decoder.wasm        # application/wasm
curl -I https://<your-domain>/media-cache.js                  # max-age=0
```

- Run a second `curl -I` on a model. `x-vercel-cache: HIT` means the edge is serving it.
- Run Lighthouse (Chrome DevTools → Lighthouse, mobile) on `/` and `/services/`.
- Open the 3D hero and the services on a real iPhone and an Android phone, over Wi-Fi and 4G. Check the intro, the scroll, the drift, the sound after the first tap, and light and dark mode.

## 7. Localhost lag vs production

`npm run dev` (`next dev --webpack`) is **not** representative. It compiles on demand, ships unminified React in dev mode with extra checks, and runs Fast Refresh. The first visit to each page is slow. Slow disks, antivirus scans of `node_modules`, and other open apps make it worse. Network speed has almost no effect on localhost.

To compare fairly:

1. Run `npm run build`, then `npm run preview` (serves the `out/` folder locally). This is the same code that Vercel serves.
2. Deploy a preview to Vercel and open the same pages there.
3. In Chrome DevTools → Performance, record the same scroll on both. Compare frame times and long tasks. Use the Network tab (with "Disable cache" off and then on) to compare load time.

- Lag in dev but not in preview or production: it is dev-mode overhead, so ignore it.
- Lag in preview and production both: the cause is rendering (WebGL, model size, video decode) or the device's GPU, not the network.
- Lag only in production: the cause is download size or latency. Check that models are cached (`x-vercel-cache`) and how large the files are.

## 8. Media scripts (local only)

The scripts in `scripts/studio/` and `scripts/media/` encode video with ffmpeg.
The Windows ffmpeg package is not in `package.json`, because Vercel builds on
Linux and cannot install it. Install it locally, without saving, when you need
those scripts:

```powershell
npm install --no-save @ffmpeg-installer/win32-x64
```
