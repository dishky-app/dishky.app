// import { defineConfig } from "vite";
// import react from "@vitejs/plugin-react";

// // Source files keep the plain .js extension (JSX inside), so esbuild is told to treat them as JSX.
// // Dev server stays on port 3000 (the same port the CRA app used) so ALLOWED_ORIGINS / CORS keep working.
// export default defineConfig({
//   plugins: [react()],
//   esbuild: { loader: "jsx", include: /src\/.*\.js$/, exclude: [] },
//   optimizeDeps: { esbuildOptions: { loader: { ".js": "jsx" } } },
//   server: { port: 3001, strictPort: true },
//   build: {
//     outDir: "dist", sourcemap: true, chunkSizeWarningLimit: 2500,
//     cssMinify: false
//   },
// });



import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  // Allow JSX inside .js source files
  esbuild: {
    loader: "jsx",
    include: /src\/.*\.js$/,
    exclude: []
  },

  optimizeDeps: {
    esbuildOptions: {
      loader: { ".js": "jsx" }
    }
  },

  // CSS source maps for localhost DevTools
  css: {
    devSourcemap: true
  },

  server: {
    port: 3001,
    strictPort: true
  },

  build: {
    outDir: "dist",
    sourcemap: true,
    chunkSizeWarningLimit: 2500,
    cssMinify: false
  }
});

