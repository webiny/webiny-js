import path from "node:path";
import { createTestConfig } from "../../testing";

// The module exists only inside Cloudflare's runtime.
const workersModule = path.join(import.meta.dirname, "__tests__/runtime/cloudflareWorkers.ts");

export default async () => {
    return createTestConfig({
        path: import.meta.dirname,
        vitestConfig: {
            alias: { "cloudflare:workers": workersModule }
        }
    });
};
