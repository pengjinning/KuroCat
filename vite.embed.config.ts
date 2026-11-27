import path from 'node:path';
import { defineConfig } from 'vite';

/**
 * Builds the embeddable browser runtime as ONE self-contained classic script:
 *
 *   dist-embed/kurocat-embed.js   (IIFE — CSS inlined, three.js inlined, zero side files)
 *
 * Design constraints:
 *  - `formats: ['iife']` + `inlineDynamicImports`: the lazily-imported 3D engine (three.js)
 *    is folded into the same file. A plain `<script src>` tag cannot resolve dynamic
 *    `import()` chunks across origins reliably, and the deliverable must be a single file.
 *  - Shell CSS is imported with `?inline` in src/embedEntry.ts and injected at runtime, so
 *    there is no sidecar stylesheet to link (`build.lib.css: false`).
 *  - `assetsInlineLimit` is raised so the BigFish sprites and audio data stay inside the JS.
 *  - `exports: 'named'` + a single class export so `window.KuroCat` *is* the class.
 */
export default defineConfig({
  define: {
    __KUROCAT_VERSION__: JSON.stringify(process.env.KUROCAT_EMBED_VERSION ?? 'dev'),
  },
  build: {
    outDir: path.resolve(__dirname, 'dist-embed'),
    emptyOutDir: true,
    target: ['safari13', 'chrome90'],
    cssCodeSplit: false,
    assetsInlineLimit: 4 * 1024 * 1024,
    lib: {
      entry: path.resolve(__dirname, 'src/embedEntry.ts'),
      // NOT `KuroCat`: Rollup's IIFE wrapper does `var <name> = (function(){...; return ns})()`
      // at global scope, which would clobber the class we assign to `window.KuroCat` inside
      // the module. Use a private namespace name; the public contract is set explicitly in code.
      name: 'KuroCatEmbedNS',
      formats: ['iife'],
      fileName: () => 'kurocat-embed.js',
      css: false,
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        exports: 'named',
      },
    },
  },
});
