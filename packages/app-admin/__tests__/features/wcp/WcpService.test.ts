import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EnvConfigFeature } from "@webiny/app/features/envConfig/feature.js";
import { WcpGateway } from "~/features/wcp/abstractions.js";
import { WcpFeature } from "~/features/wcp/feature.js";
import type { WcpProjectStatusDto } from "~/features/wcp/types.js";
import type { WcpProjectDto } from "~/features/wcp/types.js";

class MemoryLocalStorage implements LocalStorage.Interface {
    private values = new Map<string, unknown>();

    get<T = string>(key: string): T | undefined {
        return this.values.get(key) as T | undefined;
    }

    set<T = string>(key: string, value: T): void {
        this.values.set(key, value);
    }

    remove(key: string): void {
        this.values.delete(key);
    }

    clear(): void {
        this.values.clear();
    }

    keys(): string[] {
        return [...this.values.keys()];
    }
}

const status: WcpProjectStatusDto = {
    message: { type: "yellow", text: "Renew soon." }
};

interface SetupParams {
    fetchProject: () => Promise<WcpProjectDto | null>;
    localStorage?: MemoryLocalStorage;
    wcpProjectId?: string;
}

const setup = (params: SetupParams) => {
    const { fetchProject, localStorage = new MemoryLocalStorage() } = params;
    const wcpProjectId = "wcpProjectId" in params ? params.wcpProjectId : "org/project";
    const container = new Container();
    WcpFeature.register(container);
    container.registerInstance(WcpGateway, { fetchProject });
    container.registerInstance(LocalStorage, localStorage);
    EnvConfigFeature.register(container, {
        apiUrl: "",
        debug: false,
        deploymentId: "",
        graphqlApiUrl: "",
        telemetryEnabled: false,
        telemetryUserId: undefined,
        trashBinRetentionPeriodDays: 30,
        wcpProjectId,
        websocketUrl: ""
    });

    return { localStorage, service: WcpFeature.resolve(container).service };
};

describe("WcpService", () => {
    it("loads the status and the environment, and caches only those two", async () => {
        const project = {
            status,
            environment: { id: "dev#atfnvduid5" }
        };
        const { service, localStorage } = setup({ fetchProject: async () => project });

        await vi.waitFor(() => expect(service.getEnvironment()?.slug).toBe("dev"));

        expect(service.getStatusMessage()).toEqual({ type: "yellow", text: "Renew soon." });
        expect(localStorage.keys()).toEqual(["wcp/status", "wcp/environment"]);
    });

    it("uses the cached values until the project is loaded", () => {
        const localStorage = new MemoryLocalStorage();
        localStorage.set("wcp/status", status);
        localStorage.set("wcp/environment", { id: "dev#atfnvduid5" });

        const { service } = setup({ localStorage, fetchProject: () => new Promise(() => {}) });

        expect(service.getStatusMessage()?.text).toBe("Renew soon.");
        expect(service.getEnvironment()?.slug).toBe("dev");
    });

    it("has no message and no environment when nothing is cached yet", () => {
        const { service } = setup({ fetchProject: () => new Promise(() => {}) });

        expect(service.getStatusMessage()).toBeNull();
        expect(service.getEnvironment()).toBeNull();
    });

    it("asks for nothing when the project isn't linked to WCP", () => {
        const fetchProject = vi.fn();

        setup({ fetchProject, wcpProjectId: undefined });

        expect(fetchProject).not.toHaveBeenCalled();
    });

    it.each([
        ["linked", "org/project"],
        ["not linked", undefined]
    ])("removes the license an older admin cached, in a %s project", (_, wcpProjectId) => {
        const localStorage = new MemoryLocalStorage();
        localStorage.set("wcp/project", { orgId: "org", projectId: "project" });

        setup({ localStorage, wcpProjectId, fetchProject: () => new Promise(() => {}) });

        expect(localStorage.keys()).toEqual([]);
    });
});
