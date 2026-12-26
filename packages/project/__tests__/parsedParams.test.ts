import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineExtension } from "~/defineExtension/index.js";
import { Telemetry } from "~/extensions/Telemetry.js";
import { DefaultGetProjectConfigService } from "~/services/GetProjectConfigService/GetProjectConfigService.js";
import { DefaultValidateProjectConfigService } from "~/services/ValidateProjectConfigService/ValidateProjectConfigService.js";
import type {
    GetProjectService,
    LoggerService,
    ProjectSdkParamsService
} from "~/abstractions/index.js";

/*
 * Rendering `webiny.config.tsx` needs a real project on disk. These tests are about what extension
 * code receives after it, so the rendered config is supplied directly.
 */
const rendered = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("~/services/GetProjectConfigService/renderConfig.js", () => ({
    renderConfig: async () => rendered.current
}));

const received = {
    build: [] as unknown[],
    validate: [] as unknown[],
    asyncChecks: [] as unknown[],
    schemaContexts: [] as unknown[]
};

const WithDefaults = defineExtension({
    type: "Test/WithDefaults",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        enabled: z.boolean().default(false),
        mode: z.enum(["a", "b"]).default("a"),
        label: z.string().optional()
    }),
    build: params => {
        received.build.push(params);
    },
    validate: params => {
        received.validate.push(params);
    }
});

/*
 * Like the `zodSrcPath` extensions: the schema is a function of `{ project }`, and it has an async
 * refinement (and a transform), so it can only be parsed asynchronously.
 */
const AsyncFromFunction = defineExtension({
    type: "Test/AsyncFromFunction",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: ctx => {
        received.schemaContexts.push(ctx);
        return z.object({
            src: z
                .string()
                .superRefine(async (value, refinementCtx) => {
                    received.asyncChecks.push(value);
                    await Promise.resolve();
                    if (!value.endsWith(".ts")) {
                        refinementCtx.addIssue({ code: "custom", message: "Not a .ts file." });
                    }
                })
                .transform(value => value.toUpperCase()),
            singleton: z.boolean().optional().default(true)
        });
    },
    build: params => {
        received.build.push(params);
    }
});

// A schema whose parsed output is `null`: a cached `null` must not read as "not parsed yet".
const ParsesToNull = defineExtension({
    type: "Test/ParsesToNull",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({ ignored: z.string().optional() }).transform(() => null),
    build: params => {
        received.build.push(params);
    }
});

const project = { name: "test-project" };

const createServices = () => {
    const getProjectConfig = new DefaultGetProjectConfigService(
        { execute: () => project } as unknown as GetProjectService.Interface,
        {
            get: () => ({
                extensions: [
                    WithDefaults.def,
                    AsyncFromFunction.def,
                    ParsesToNull.def,
                    Telemetry.def
                ]
            })
        } as unknown as ProjectSdkParamsService.Interface,
        {
            info: () => {},
            debug: () => {},
            error: () => {},
            warn: () => {}
        } as unknown as LoggerService.Interface
    );

    return {
        getProjectConfig: () => getProjectConfig.execute(),
        validate: new DefaultValidateProjectConfigService()
    };
};

describe("extension params", () => {
    beforeEach(() => {
        received.build = [];
        received.validate = [];
        received.asyncChecks = [];
        received.schemaContexts = [];
    });

    it("gives `build`, `validate` and `.params` the defaults of omitted props once validated", async () => {
        rendered.current = { "Test/WithDefaults": { label: "x" } };
        const services = createServices();

        const projectConfig = await services.getProjectConfig();
        await services.validate.execute(projectConfig);

        const [extension] = projectConfig.extensionsByType(WithDefaults);
        await extension.build();

        const expected = { enabled: false, mode: "a", label: "x" };
        expect(extension.params).toEqual(expected);
        expect(received.validate).toEqual([expected]);
        expect(received.build).toEqual([expected]);
    });

    it("keeps the parsed params for later reads of the same rendered config", async () => {
        rendered.current = { "Project/Telemetry": {} };
        const services = createServices();

        await services.validate.execute(await services.getProjectConfig());

        // A later read, like `IsTelemetryEnabled`'s, builds new instances and doesn't validate.
        const laterConfig = await services.getProjectConfig();
        const [telemetry] = laterConfig.extensionsByType(Telemetry);
        expect(telemetry.params).toEqual({ enabled: true });
    });

    it("keeps a parsed `null` for later reads, instead of falling back to the raw params", async () => {
        rendered.current = { "Test/ParsesToNull": { ignored: "x" } };
        const services = createServices();

        await services.validate.execute(await services.getProjectConfig());

        const laterConfig = await services.getProjectConfig();
        const [extension] = laterConfig.extensionsByType(ParsesToNull);
        await extension.build();

        expect(extension.params).toBeNull();
        expect(received.build).toEqual([null]);
    });

    it("parses nothing until validation, so no async check runs on hydration", async () => {
        rendered.current = {
            "Test/WithDefaults": {},
            "Test/AsyncFromFunction": { src: "hook.ts" }
        };
        const services = createServices();

        const projectConfig = await services.getProjectConfig();

        expect(received.schemaContexts).toEqual([]);
        expect(received.asyncChecks).toEqual([]);
        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({});
        expect(projectConfig.extensionsByType(AsyncFromFunction)[0].params).toEqual({
            src: "hook.ts"
        });
    });

    it("validates and builds a schema-as-function with an async refinement", async () => {
        rendered.current = { "Test/AsyncFromFunction": { src: "hook.ts" } };
        const services = createServices();

        const projectConfig = await services.getProjectConfig();
        await services.validate.execute(projectConfig);

        const [extension] = projectConfig.extensionsByType(AsyncFromFunction);
        await extension.build();

        const expected = { src: "HOOK.TS", singleton: true };
        expect(received.schemaContexts).toEqual([{ project }]);
        expect(received.asyncChecks).toEqual(["hook.ts"]);
        expect(extension.params).toEqual(expected);
        expect(received.build).toEqual([expected]);
    });

    it("parses a rendered config once, however often it's read and validated", async () => {
        rendered.current = { "Test/AsyncFromFunction": { src: "hook.ts" } };
        const services = createServices();

        await services.validate.execute(await services.getProjectConfig());
        await services.validate.execute(await services.getProjectConfig());

        expect(received.asyncChecks).toEqual(["hook.ts"]);
    });

    it("parses a config rendered again, instead of reusing the old result", async () => {
        rendered.current = { "Test/WithDefaults": { enabled: true } };
        const first = createServices();
        await first.validate.execute(await first.getProjectConfig());

        rendered.current = { "Test/WithDefaults": { mode: "b" } };
        const second = createServices();
        const projectConfig = await second.getProjectConfig();
        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({ mode: "b" });

        await second.validate.execute(projectConfig);
        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({
            enabled: false,
            mode: "b"
        });
    });

    it("fails validation of an invalid prop with the same message, and keeps the raw params", async () => {
        rendered.current = { "Test/WithDefaults": { enabled: "yes" } };
        const services = createServices();

        const projectConfig = await services.getProjectConfig();
        await expect(services.validate.execute(projectConfig)).rejects.toThrow(
            "Validation failed for extension of type Test/WithDefaults: [enabled] Invalid input: expected boolean, received string"
        );

        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({
            enabled: "yes"
        });
        expect(received.validate).toEqual([]);
    });

    it("fails validation when an async refinement rejects the value", async () => {
        rendered.current = { "Test/AsyncFromFunction": { src: "hook.js" } };
        const services = createServices();

        await expect(services.validate.execute(await services.getProjectConfig())).rejects.toThrow(
            "Validation failed for extension of type Test/AsyncFromFunction: [src] Not a .ts file."
        );
    });
});
