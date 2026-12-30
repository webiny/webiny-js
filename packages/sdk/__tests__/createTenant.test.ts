import { describe, expect, it, vi } from "vitest";
import { Webiny } from "~/index.js";

const createSdk = () => {
    const inputs: unknown[] = [];
    const fetchFn = vi.fn(async (_url: string, options: RequestInit) => {
        inputs.push(JSON.parse(String(options.body)).variables.input);
        const data = { tenantManager: { createTenant: { data: true, error: null } } };
        return new Response(JSON.stringify({ data }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    });
    const sdk = new Webiny({
        endpoint: "https://api.example.com",
        token: "token-1",
        tenant: "root",
        fetch: fetchFn as unknown as typeof fetch
    });
    return { sdk, inputs };
};

describe("tenantManager.createTenant", () => {
    it("sends the storage the tenant is installed on, and the project's own extension fields", async () => {
        const { sdk, inputs } = createSdk();
        const data = { id: "acme", name: "Acme", extensions: { storage: "eu", plan: "pro" } };

        const result = await sdk.tenantManager.createTenant({ data });

        expect(result.isOk()).toBe(true);
        expect(inputs).toEqual([data]);
    });

    it("sends no extensions when none are given", async () => {
        const { sdk, inputs } = createSdk();

        await sdk.tenantManager.createTenant({ data: { name: "Acme" } });

        expect(inputs).toEqual([{ name: "Acme" }]);
    });

    it("refuses a storage that isn't an id, before sending anything", async () => {
        const { sdk, inputs } = createSdk();
        const extensions = { storage: 1 as unknown as string };

        const result = await sdk.tenantManager.createTenant({ data: { name: "Acme", extensions } });

        expect(result.error?.code).toBe("VALIDATION_ERROR");
        expect(inputs).toEqual([]);
    });
});
