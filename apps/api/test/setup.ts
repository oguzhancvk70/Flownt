import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

process.env.NODE_ENV = "test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, "../../../.env") });

// Testler ana veritabanı yerine ayrı bir test veritabanına karşı çalışır.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
