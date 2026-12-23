import { describe, expect, it, vi } from "vitest";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";
import { WcpEnvironmentLoader } from "~/features/wcp/WcpEnvironment/WcpEnvironmentLoader.js";

const createProjectEnvironment = (id: string): WcpProjectEnvironment => {
    return { id, apiKey: "api-key", org: { id: "acme" }, project: { id: "website" } };
};

describe("WcpEnvironmentLoader", () => {
    it("returns null when the project isn't linked to WCP", async () => {
        const getEnvironmentId = vi.fn();
        const loader = new WcpEnvironmentLoader(null, getEnvironmentId);

        expect(await loader.load()).toBeNull();
        expect(getEnvironmentId).not.toHaveBeenCalled();
    });

    it("uses the ID the CLI wrote, without asking WCP", async () => {
        const getEnvironmentId = vi.fn();
        const loader = new WcpEnvironmentLoader(
            createProjectEnvironment("dev#atfnvduid5"),
            getEnvironmentId
        );

        const environment = await loader.load();

        expect(environment?.toDto()).toEqual({ id: "dev#atfnvduid5", isProduction: false });
        expect(getEnvironmentId).not.toHaveBeenCalled();
    });

    it("asks WCP once when only the API key is known", async () => {
        const getEnvironmentId = vi.fn().mockResolvedValue("production#6xkarwgfha");
        const loader = new WcpEnvironmentLoader(createProjectEnvironment(""), getEnvironmentId);

        const [first, second] = await Promise.all([loader.load(), loader.load()]);
        const third = await loader.load();

        expect(first?.isProduction()).toBe(true);
        expect(second).toBe(first);
        expect(third).toBe(first);
        expect(getEnvironmentId).toHaveBeenCalledTimes(1);
        expect(getEnvironmentId).toHaveBeenCalledWith({
            orgId: "acme",
            projectId: "website",
            projectEnvironmentApiKey: "api-key"
        });
    });

    it("asks again after WCP couldn't answer", async () => {
        const getEnvironmentId = vi
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce("dev#atfnvduid5");
        const loader = new WcpEnvironmentLoader(createProjectEnvironment(""), getEnvironmentId);

        expect(await loader.load()).toBeNull();
        expect((await loader.load())?.id).toBe("dev#atfnvduid5");
        expect(getEnvironmentId).toHaveBeenCalledTimes(2);
    });
});
