import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import site from './site.config.json' with { type: 'json' }

/**
 * Content-Security-Policy for the production build.
 * - Only same-origin scripts (no inline JS, no third-party scripts).
 * - No outbound network calls (connect-src 'self'): the site never calls any API.
 * - Images may come from https sources (legal product/company images referenced by data).
 * Not applied in dev because Vite's HMR client needs inline scripts / websockets.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  'upgrade-insecure-requests',
].join('; ')

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function siteHtml(): Plugin {
  return {
    name: 'aih-site-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const csp = ctx.server ? '' : `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`
        return html
          .replaceAll('%SITE_NAME%', escapeHtml(site.name))
          .replaceAll('%SITE_DESCRIPTION%', escapeHtml(site.description))
          .replaceAll('%SITE_LANG%', escapeHtml(site.language))
          .replace('<!--CSP-->', csp)
      },
    },
  }
}

export default defineConfig({
  // Relative base + HashRouter => works under any GitHub Pages sub-path, refresh never 404s.
  base: './',
  plugins: [react(), tailwindcss(), siteHtml()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as never)
