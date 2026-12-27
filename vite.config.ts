import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Social crawlers need an absolute image address. Netlify sets URL for the production site;
 * SITE_URL overrides it. Without either, the relative path is kept, which works on the same origin.
 */
function absoluteSocialImages(): Plugin {
  return {
    name: 'absolute-social-images',
    transformIndexHtml(html) {
      const base = (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');
      return base ? html.replace(/(content=")(\/og-image\.png")/g, `$1${base}$2`) : html;
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), absoluteSocialImages()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
