import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fetchWcpEnvironment } from "@webiny/wcp";
import type { WcpEnvironmentResponseDto } from "@webiny/wcp/types.js";
import type { WcpProjectEnvironment } from "@webiny/wcp/types.js";
import type { Logger } from "~/features/logger/abstractions.js";
import { WcpEnvironmentLoader } from "~/features/wcp/WcpEnvironment/WcpEnvironmentLoader.js";
import { WcpLicenseLoader } from "~/features/wcp/WcpLicenseLoader.js";

vi.mock("@webiny/wcp", async importOriginal => {
    const original = await importOriginal<typeof import("@webiny/wcp")>();
    return { ...original, fetchWcpEnvironment: vi.fn() };
});

const fetchMock = vi.mocked(fetchWcpEnvironment);

const createLogger = (): Logger.Interface => {
    return {
        trace: vi.fn(),
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        fatal: vi.fn(),
        log: vi.fn()
    };
};

const useProjectEnvironment = (id: string | null) => {
    let projectEnvironment: WcpProjectEnvironment | null = null;
    if (id !== null) {
        projectEnvironment = { id, apiKey: "api-key", org: { id: "acme" }, project: { id: "web" } };
    }
    vi.spyOn(WcpLicenseLoader, "getProjectEnvironment").mockReturnValue(projectEnvironment);
};

const response = (id: string): WcpEnvironmentResponseDto => {
    return {
        id,
        status: "enabled",
        name: "Dev",
        apiKey: "api-key",
        org: { id: "acme", name: "Acme" },
        project: { id: "web", name: "Web" },
        user: null
    };
};

afterEach(() => {
    WcpEnvironmentLoader.reset();
    vi.restoreAllMocks();
    fetchMock.mockReset();
});

describe("WcpEnvironmentLoader", () => {
    it("returns null when the project isn't linked to WCP", async () => {
        useProjectEnvironment(null);

        expect(await WcpEnvironmentLoader.load(createLogger())).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("uses the ID the CLI wrote, without asking WCP", async () => {
        useProjectEnvironment("dev#atfnvduid5");

        const environment = await WcpEnvironmentLoader.load(createLogger());

        expect(environment?.id).toBe("dev#atfnvduid5");
        expect(environment?.isProduction()).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("asks WCP once when only the API key is known", async () => {
        useProjectEnvironment("");
        fetchMock.mockResolvedValue(response("production#6xkarwgfha"));
        const logger = createLogger();

        const [first, second] = await Promise.all([
            WcpEnvironmentLoader.load(logger),
            WcpEnvironmentLoader.load(logger)
        ]);
        const third = await WcpEnvironmentLoader.load(logger);

        expect(first?.isProduction()).toBe(true);
        expect(second).toBe(first);
        expect(third).toBe(first);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith({
            apiKey: "api-key",
            orgId: "acme",
            projectId: "web",
            timeoutMs: 3_000
        });
    });

    it("doesn't wait on a lookup that another kernel abandoned", async () => {
        useProjectEnvironment("");
        fetchMock.mockReturnValueOnce(new Promise(() => {}));
        fetchMock.mockResolvedValueOnce(response("dev#atfnvduid5"));
        const logger = createLogger();
        void WcpEnvironmentLoader.load(logger, { id: Symbol("Kernel") });

        const environment = await WcpEnvironmentLoader.load(logger, { id: Symbol("Kernel") });
        const again = await WcpEnvironmentLoader.load(logger, { id: Symbol("Kernel") });

        expect(environment?.id).toBe("dev#atfnvduid5");
        expect(again).toBe(environment);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("logs a failed lookup and asks again on the next call", async () => {
        useProjectEnvironment("");
        const error = new Error("WCP returned 500 for the project environment.");
        fetchMock.mockRejectedValueOnce(error);
        fetchMock.mockResolvedValueOnce(response("dev#atfnvduid5"));
        const logger = createLogger();

        expect(await WcpEnvironmentLoader.load(logger)).toBeNull();
        expect(logger.warn).toHaveBeenCalledWith(
            { error },
            "Could not get the WCP environment of the project."
        );

        const environment = await WcpEnvironmentLoader.load(logger);
        expect(environment?.id).toBe("dev#atfnvduid5");
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
