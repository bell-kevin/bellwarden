import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
  // Relative asset paths, so the same build works at
  // bell-kevin.github.io/bellwarden/ or at a domain's root.
  base: './',
});
