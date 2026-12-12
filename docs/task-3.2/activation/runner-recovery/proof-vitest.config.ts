import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['docs/task-3.2/activation/proof-helper.test.ts'], environment: 'node', maxWorkers: 1 } });
