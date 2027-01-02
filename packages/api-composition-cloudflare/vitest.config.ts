import { createRequire } from "node:module";
import path from "node:path";
import { createTestConfig } from "../../testing";

const require = createRequire(import.meta.url);

// The module exists only inside Cloudflare's runtime.
const workersModule = path.join(import.meta.dirname, "__tests__/runtime/cloudflareWorkers.ts");

// Outside Cloudflare's runtime the package is empty, so the tests load the file it has for Workers.
const pgCloudflare = path.dirname(require.resolve("pg-cloudflare/package.json"));
const pgCloudflareSocket = path.join(pgCloudflare, "dist/index.js");

export default async () => {
    return createTestConfig({
        path: import.meta.dirname,
        vitestConfig: {
            alias: {
                "cloudflare:workers": workersModule,
                "pg-cloudflare": pgCloudflareSocket
            }
        }
    });
};
