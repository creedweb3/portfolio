# Deep Patel: portfolio

Personal portfolio site. Plain HTML, CSS and JavaScript with a small WebGL hero effect. No framework, no build step.

## Run locally

```bash
python3 tools/serve.py 4321
```

Then open http://localhost:4321.

## Tests

Headless Chromium checks: meta tags, no phone number, 7 screen sizes, no sideways scroll, menu, slider, reduced motion, no-JS.

```bash
node tests/site.test.mjs
```

Needs `playwright-core` (set `PW_CORE` to its folder if it isn't installed here, and `CHROME_PATH` to a headless Chromium if needed).

## Assets

`tools/build_assets.py` rebuilds the subset fonts, images, icon sprite and the 1200x630 share image (needs fonttools, brotli, Pillow).

## Deploy

Static files, served as-is by Cloudflare Pages (`_headers` sets security and cache headers).
