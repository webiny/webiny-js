import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineExtension } from "~/defineExtension/index.js";
import { DefaultGetProjectConfigService } from "~/services/GetProjectConfigService/GetProjectConfigService.js";
import type {
    GetProjectService,
    LoggerService,
    ProjectSdkParamsService
} from "~/abstractions/index.js";

/*
 * Rendering `webiny.config.tsx` needs a real project on disk. These tests are about what happens
 * after it, so the rendered config is supplied directly.
 */
const rendered = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("~/services/GetProjectConfigService/renderConfig.js", () => ({
    renderConfig: async () => rendered.current
}));

const Defined = defineExtension({
    type: "Test/Defined",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({ value: z.string() })
});

const Undefined = defineExtension({
    type: "Test/Undefined",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({ value: z.string() })
});

const readConfig = async (config: Record<string, unknown>) => {
    rendered.current = config;
    const warnings: string[] = [];
    const service = new DefaultGetProjectConfigService(
        { execute: () => ({}) } as unknown as GetProjectService.Interface,
        // The SDK knows only `Test/Defined`; nothing registers `Test/Undefined`.
        {
            get: () => ({ extensions: [Defined.def] })
        } as unknown as ProjectSdkParamsService.Interface,
        {
            info: () => {},
            debug: () => {},
            error: () => {},
            warn: (message: string) => warnings.push(message)
        } as unknown as LoggerService.Interface
    );
    return { projectConfig: await service.execute(), warnings };
};

describe("reading an extension type with no registered definition", () => {
    it("throws, naming the type, when the config rendered it", async () => {
        const { projectConfig, warnings } = await readConfig({
            "Test/Defined": { value: "a" },
            "Test/Undefined": { value: "b" }
        });

        expect(() => projectConfig.extensionsByType(Undefined)).toThrow(/Test\/Undefined/);
        expect(() => projectConfig.extensionsByType("Test/Undefined")).toThrow(
            /no definition is registered for it/
        );
        expect(warnings).toEqual([
            "Could not find extension definition for type: Test/Undefined. Skipping..."
        ]);
    });

    it("still returns the rendered entries of a type that has a definition", async () => {
        const { projectConfig } = await readConfig({
            "Test/Defined": { value: "a" },
            "Test/Undefined": { value: "b" }
        });

        expect(projectConfig.extensionsByType(Defined).map(ext => ext.params)).toEqual([
            { value: "a" }
        ]);
    });

    it("returns an empty list for a type the config didn't render, defined or not", async () => {
        const { projectConfig } = await readConfig({ "Test/Defined": { value: "a" } });

        expect(projectConfig.extensionsByType(Undefined)).toEqual([]);
        expect(projectConfig.extensionsByType("Test/NeverRendered")).toEqual([]);
    });
});
