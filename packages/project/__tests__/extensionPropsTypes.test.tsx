import React from "react";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { defineExtension } from "~/defineExtension/index.js";
import { Telemetry } from "~/extensions/Telemetry.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";

/*
 * The type assertions here are checked by `tsc` through the package's tsconfig, which includes
 * `__tests__`. At runtime, `expectTypeOf` checks nothing.
 */

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const rendered: { enabled: unknown }[] = [];

const WithDefault = defineExtension({
    type: "Test/WithDefault",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        enabled: z.boolean().default(false),
        label: z.string()
    }),
    build: params => {
        expectTypeOf(params.enabled).toEqualTypeOf<boolean>();
    },
    validate: params => {
        expectTypeOf(params.enabled).toEqualTypeOf<boolean>();
    },
    render: props => {
        expectTypeOf(props.enabled).toEqualTypeOf<boolean | undefined>();
        rendered.push({ enabled: props.enabled });
        return null;
    }
});

describe("extension props", () => {
    it("makes a defaulted param optional in JSX, and keeps a param without a default required", () => {
        expectTypeOf<React.ComponentProps<typeof Telemetry>["enabled"]>().toEqualTypeOf<
            boolean | undefined
        >();

        const elements = [
            <Telemetry key="telemetry" />,
            <WithDefault key="with-default" label="Label" />,
            // @ts-expect-error `label` has no default, so it's still required.
            <WithDefault key="without-label" />
        ];

        expect(elements).toHaveLength(3);
    });

    it("passes the props to render as written, without the defaults", async () => {
        rendered.length = 0;
        const Extensions = () => <WithDefault label="Label" />;

        const config = (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;

        expect(rendered).toEqual([{ enabled: undefined }]);
        expect(config["Test/WithDefault"]).toEqual({ label: "Label" });
    });
});
