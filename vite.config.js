import { defineConfig } from 'vite';

// Relative asset URLs support BOTH github.io/repository/ and raw.fizxtchr.com/.
// The WebAssembly file and the dedicated Web Worker are emitted as local assets.
export default defineConfig({
  base: './',
});
