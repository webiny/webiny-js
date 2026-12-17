import React from "react";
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
 * Loading `webiny.config.tsx` needs a real project on disk. These tests are about what extension
 * code receives, so the config's extensions are given directly and rendered as `renderConfig` would.
 */
const config = vi.hoisted(() => ({ current: null as unknown }));

vi.mock("~/services/GetProjectConfigService/renderConfig.js", async () => {
    const { renderExtensions } = await import(
        "~/services/GetProjectConfigService/renderExtensions.js"
    );
    return {
        renderConfig: (params: { project: any; sdkParams: any }) => {
            return renderExtensions({
                Extensions: () => config.current as React.ReactElement,
                sdkParams: params.sdkParams,
                project: params.project
            });
        }
    };
});

const received = {
    render: [] as unknown[],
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
    render: props => {
        received.render.push(props);
        return null;
    },
    build: params => {
        received.build.push(params);
    },
    validate: params => {
        received.validate.push(params);
    }
});

/*
 * Like the `zodSrcPath` extensions: the schema is a function of `{ project }`, with an async check
 * and a transform.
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
    render: props => {
        received.render.push(props);
        return null;
    },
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
                extensions: [WithDefaults.def, AsyncFromFunction.def, Telemetry.def]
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
        received.render = [];
        received.build = [];
        received.validate = [];
        received.asyncChecks = [];
        received.schemaContexts = [];
    });

    it("gives `render`, `build`, `validate` and `.params` the same parsed params", async () => {
        config.current = <WithDefaults label="x" />;
        const services = createServices();

        const projectConfig = await services.getProjectConfig();
        await services.validate.execute(projectConfig);

        const [extension] = projectConfig.extensionsByType(WithDefaults);
        await extension.build();

        const expected = { enabled: false, mode: "a", label: "x" };
        expect(received.render).toEqual([expected]);
        expect(extension.params).toEqual(expected);
        expect(received.validate).toEqual([expected]);
        expect(received.build).toEqual([expected]);
    });

    it("gives `.params` the defaults without validation having run", async () => {
        config.current = (
            <>
                <Telemetry />
                <WithDefaults />
            </>
        );
        const services = createServices();

        // Like `IsTelemetryEnabled`, which reads the config without validating it.
        const projectConfig = await services.getProjectConfig();

        expect(projectConfig.extensionsByType(Telemetry)[0].params).toEqual({ enabled: true });
        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({
            enabled: false,
            mode: "a"
        });
    });

    it("parses a schema function with an async check while rendering, once, however often it's read", async () => {
        config.current = <AsyncFromFunction src="hook.ts" />;
        const services = createServices();

        await services.validate.execute(await services.getProjectConfig());
        const projectConfig = await services.getProjectConfig();
        await services.validate.execute(projectConfig);

        const [extension] = projectConfig.extensionsByType(AsyncFromFunction);
        await extension.build();

        const expected = { src: "HOOK.TS", singleton: true };
        expect(received.schemaContexts).toEqual([{ project }]);
        expect(received.asyncChecks).toEqual(["hook.ts"]);
        expect(received.render).toEqual([expected]);
        expect(extension.params).toEqual(expected);
        expect(received.build).toEqual([expected]);
    });

    it("fails validation of an invalid prop with the same message, and keeps the params as written", async () => {
        config.current = <WithDefaults enabled={"yes" as unknown as boolean} />;
        const services = createServices();

        const projectConfig = await services.getProjectConfig();
        await expect(services.validate.execute(projectConfig)).rejects.toThrow(
            "Validation failed for extension of type Test/WithDefaults: [enabled] Invalid input: expected boolean, received string"
        );

        expect(projectConfig.extensionsByType(WithDefaults)[0].params).toEqual({
            enabled: "yes"
        });
        expect(received.render).toEqual([]);
        expect(received.validate).toEqual([]);
    });

    it("fails validation when an async check rejects the value", async () => {
        config.current = <AsyncFromFunction src="hook.js" />;
        const services = createServices();

        await expect(services.validate.execute(await services.getProjectConfig())).rejects.toThrow(
            "Validation failed for extension of type Test/AsyncFromFunction: [src] Not a .ts file."
        );
        expect(received.render).toEqual([]);
    });
});
