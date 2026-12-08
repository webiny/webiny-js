import net from "node:net";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { pickPglitePort } from "~/serve/spawnPglite.js";
import { PglitePorts } from "~/serve/spawnPglite.js";

const listen = (port: number, host: string): Promise<net.Server> =>
    new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once("error", reject);
        server.listen(port, host, () => resolve(server));
    });

const close = (server: net.Server): Promise<void> =>
    new Promise(resolve => server.close(() => resolve()));

describe("pickPglitePort", () => {
    it("uses a configured port as is", async () => {
        await expect(pickPglitePort({ port: 6000, dataDir: "/data" })).resolves.toBe(6000);
    });

    it("skips a port another process holds on 127.0.0.1", async () => {
        const first = await pickPglitePort({ port: null, dataDir: "/data" });
        expect(first).toBeGreaterThanOrEqual(54320);

        // Held on 127.0.0.1 only, where the database binds: a wildcard probe alone would miss it.
        const holder = await listen(first, "127.0.0.1");
        try {
            const next = await pickPglitePort({ port: null, dataDir: "/data" });
            expect(next).toBeGreaterThan(first);
        } finally {
            await close(holder);
        }
    });
});

describe("PglitePorts", () => {
    it("never picks automatically a port another database of the session is configured with", async () => {
        // The first free port: the one an automatic pick would take.
        const firstFree = await pickPglitePort({ port: null, dataDir: "/data" });
        const automatic = { port: null, dataDir: "/data/default" };
        const configured = { port: firstFree, dataDir: "/data/local-pg" };

        // The automatic database is picked first, as the default storage's is.
        const ports = new PglitePorts([automatic, configured]);
        const automaticPort = await ports.pick(automatic);
        const configuredPort = await ports.pick(configured);

        expect(configuredPort).toBe(firstFree);
        expect(automaticPort).not.toBe(firstFree);
    });
});
