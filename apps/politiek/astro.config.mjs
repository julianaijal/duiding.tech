import { defineConfig } from 'astro/config';

// inlineStylesheets: 'always' inlines every component-scoped CSS bundle
// (/_astro/*.css) into a <style> block in the page's <head>. Default is
// 'auto', which still emits an external stylesheet when the bundle is
// over a threshold. Lighthouse flagged /_astro/index.CwMnGcuf.css (2.2 KiB)
// as render-blocking on the critical path; inlining removes the round-trip
// entirely. Per-page HTML grows by ~2-5 KiB. Both numbers are tiny for a
// static site served from Cloudflare.
export default defineConfig({
  site: 'https://politiek.duiding.tech',
  build: {
    inlineStylesheets: 'always',
  },
});
