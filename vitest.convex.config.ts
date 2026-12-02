import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
export default defineConfig({
  plugins: [{
    name: 'password-hash-wasm-for-tests',
    enforce: 'pre',
    load(id) {
      if (!id.includes('password-hash-wasm/') || !id.endsWith('.wasm')) return null
      // Convex imports compiled modules, rather than instantiating WASM imports.
      const encoded = readFileSync(id).toString('base64')
      return `export default new WebAssembly.Module(Uint8Array.from(atob(${JSON.stringify(encoded)}), c => c.charCodeAt(0)));`
    },
  }],
  test: {
    environment: 'edge-runtime', env: { CONVEX_CLOUD_URL: 'https://test.convex.cloud' },
    include: ['convex/**/*.test.ts'], server: { deps: { inline: ['password-hash-wasm'] } },
  },
})
