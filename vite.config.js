import { defineConfig } from 'vite';
// Relatieve paden: de site werkt onder elk subpad, dus ook onder /orbis/.
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0 }, worker: { format: 'es' } });
