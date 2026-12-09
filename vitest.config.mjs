import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { PEERPOST_DATA_DIR: 'memory://' },
    fileParallelism: false,
    hookTimeout: 60000,
    testTimeout: 60000,
  },
});
