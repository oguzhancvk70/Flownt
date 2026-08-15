import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    testTimeout: 20000,
    hookTimeout: 30000,
    // Paylaşılan test veritabanına karşı çalıştığımız için dosyalar arası
    // yarış durumlarını önlemek adına test dosyaları sırayla çalıştırılır.
    fileParallelism: false,
  },
});
