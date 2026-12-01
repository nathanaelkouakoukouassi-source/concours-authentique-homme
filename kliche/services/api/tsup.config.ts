import { defineConfig } from 'tsup'

// Les paquets internes (@kliche/*) sont intégrés au bundle ; les dépendances
// externes restent dans node_modules (dont @node-rs/argon2, module natif).
export default defineConfig({
  entry: ['src/server.ts', 'src/migrate.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: [/^@kliche\//],
})
