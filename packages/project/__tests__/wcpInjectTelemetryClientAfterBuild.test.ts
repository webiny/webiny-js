import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Container } from "@webiny/di";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ApiAfterBuild } from "~/abstractions/index.js";
import { GetApp } from "~/abstractions/index.js";
import { GetProjectIdService } from "~/abstractions/index.js";
import { LoggerService } from "~/abstractions/index.js";
import { UiService } from "~/abstractions/index.js";
import { WcpService } from "~/abstractions/index.js";
import { WcpInjectTelemetryClientAfterBuild } from "~/extensions/Project/WcpInjectTelemetryClientAfterBuild.js";

const BUILT_HANDLER = "export const handler = () => {};";
const TELEMETRY_CLIENT = "export const handler = () => 'wrapped';";

describe("WcpInjectTelemetryClientAfterBuild", () => {
    let workspace: string;
    let buildFolder: string;
    const fetchMock = vi.fn();

    const runHook = async () => {
        const container = new Container();
        const join = (...parts: string[]) => path.join(workspace, ...parts);
        const logger = { info: vi.fn(), debug: vi.fn() };

        container.registerInstance(GetProjectIdService, {
            execute: async () => "org/project"
        } as unknown as GetProjectIdService.Interface);
        container.registerInstance(WcpService, {
            getWcpApiUrl: () => ({ join: (url: string) => `https://wcp.test${url}` })
        } as unknown as WcpService.Interface);
        container.registerInstance(LoggerService, logger as unknown as LoggerService.Interface);
        container.registerInstance(GetApp, {
            execute: () => ({
                paths: {
                    workspaceFolder: {
                        join: (...parts: string[]) => {
                            const folder = join(...parts);
                            return { join: (file: string) => path.join(folder, file) };
                        }
                    }
                }
            })
        } as unknown as GetApp.Interface);
        container.registerInstance(UiService, {
            warning: vi.fn()
        } as unknown as UiService.Interface);
        container.register(WcpInjectTelemetryClientAfterBuild);

        const hook = container.resolve(ApiAfterBuild);
        await hook.execute({} as Parameters<ApiAfterBuild.Interface["execute"]>[0]);
    };

    beforeEach(() => {
        workspace = fs.mkdtempSync(path.join(os.tmpdir(), "wcp-telemetry-"));
        buildFolder = path.join(workspace, "graphql", "build");
        fs.mkdirSync(buildFolder, { recursive: true });
        fs.writeFileSync(path.join(buildFolder, "handler.mjs"), BUILT_HANDLER);

        fetchMock.mockReset();
        fetchMock.mockImplementation(async () => new Response(TELEMETRY_CLIENT));
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
        fs.rmSync(workspace, { recursive: true });
    });

    it.each(["aws", "standalone"])("wraps the built handler on %s", async hostingType => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", hostingType);

        await runHook();

        const handler = fs.readFileSync(path.join(buildFolder, "handler.mjs"), "utf-8");
        const renamed = fs.readFileSync(path.join(buildFolder, "_handler.mjs"), "utf-8");
        expect(handler).toContain(TELEMETRY_CLIENT);
        expect(renamed).toBe(BUILT_HANDLER);
    });

    it("downloads nothing and leaves the build as it is on Cloudflare", async () => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "cloudflare");

        await runHook();

        const handler = fs.readFileSync(path.join(buildFolder, "handler.mjs"), "utf-8");
        expect(fetchMock).not.toHaveBeenCalled();
        expect(handler).toBe(BUILT_HANDLER);
        expect(fs.readdirSync(buildFolder)).toEqual(["handler.mjs"]);
    });
});
