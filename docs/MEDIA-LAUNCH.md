# PPF2GO production service video

The current local site can still show its existing preview. A build with a media origin uses the 4K pipeline for all seven services. The production build requires an HTTPS media origin and verifies its cache before exporting the website.

## Masters and encoding

Put the original landscape masters in the local `media-masters` folder. Use the names `ppf`, `ceramic`, `vinyl`, `detailing`, `correction`, `tint` and `uv`, with MOV, MP4 or MKV extensions. Each must be at least 3840×2160 and approximately 30 seconds or longer. Confirm the masters were captured or rendered natively at that resolution. A dimension check cannot identify an upscale. Each master should already show the complete installation, rotation and final pose.

Run `npm run media:check` and then `npm run media:prepare`. The encoder normalizes timing to 30 fps and takes the first 30 seconds. Lower source frame rates can produce repeated frames. It creates 2160p, 1440p and 1080p H.264 renditions at 30 fps. Every eight frames start a new independently decodable segment. The package includes a poster and a keyframe-aligned MP4 for browsers that need the native video fallback. The player holds the finished frame over the last 10% of the section. The output goes in `media-package`. Original masters stay local.

## CDN rollout

1. The portable default is to serve media from `/media/` on the same HTTPS domain as the website, behind the CDN or reverse proxy you choose. On a VPS, use `deploy/nginx-media.conf` inside the site's existing Nginx server block. This keeps routing separate from the website and avoids cross-origin configuration. A dedicated object bucket on a custom domain also works. For a separate media hostname, authorize the website and staging origins for GET and HEAD through CORS.
2. Upload only the generated version folder from `media-package`. Set its object metadata to `Cache-Control: public, max-age=31536000, immutable`. Use `video/mp4` for MP4, `image/webp` for posters and `application/octet-stream` for H.264 chunks. If using Cloudflare, make the version folder cache-eligible for all of these extensions. Preserve byte-range support for the MP4 fallback.
3. Upload `manifest.json` last with `Content-Type: application/json` and `Cache-Control: no-cache`. Exclude it from immutable edge caching. Keep previous version folders available for rollback.
4. Set `NEXT_PUBLIC_PPF2GO_MEDIA_ORIGIN` to the full public media base URL, including `/media/` if applicable, and `PPF2GO_SITE_ORIGIN` to the website origin. The same settings work with a VPS or static hosting. Use `npm run build:production`. It checks the public manifest, three renditions per service, CORS and an edge cache hit on the first and last segment of each rendition. It expects `CF-Cache-Status` or `X-Cache`. If using a CDN with a different header, adapt the check to the provider’s documented signal.

The media package and technical fixture are excluded from Git. Keep storage credentials out of the browser and repository. Do not upload the technical fixture as production media.

## Prelaunch checks

- Open all seven services on the staged CDN build. Inspect the real 4K source at its intended display size before approving each clip.
- On a laptop, iPhone and Android, test slow scroll, direction changes, jumps, pause and the final hold on fresh and repeat visits. Check the decoded rendition and compare fine edges during movement and at rest. Test both Wi-Fi and a limited connection.
- Record frame intervals, time to the requested frame, and first-frame load time. Check the native video fallback on browsers without the selected WebCodecs configuration. Validate actual edge hits and range responses from staging.
- The local automated technical check uses a synthetic 4K motion pattern, with desktop and emulated mobile viewports. It verifies wiring and frame selection. It cannot certify real footage quality or physical-device playback.

[Cloudflare R2 public buckets and cache](https://developers.cloudflare.com/r2/buckets/public-buckets/) · [Cloudflare R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) · [AVC WebCodecs registration](https://www.w3.org/TR/webcodecs-avc-codec-registration/)
