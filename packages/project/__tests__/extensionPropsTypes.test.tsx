import React from "react";
import { describe, expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { defineExtension } from "~/defineExtension/index.js";
import { Telemetry } from "~/extensions/Telemetry.js";

/*
 * Type tests: `yarn check:test:types -p project` type-checks them. At runtime they only make sure
 * the elements can be created.
 */

const Static = defineExtension({
    type: "Test/Static",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        enabled: z.boolean().default(false),
        src: z.string().transform(value => value.length),
        label: z.string().optional()
    }),
    build: params => {
        expectTypeOf(params.enabled).toEqualTypeOf<boolean>();
        expectTypeOf(params.src).toEqualTypeOf<number>();
    },
    validate: params => {
        expectTypeOf(params.enabled).toEqualTypeOf<boolean>();
    },
    render: props => {
        expectTypeOf(props.enabled).toEqualTypeOf<boolean>();
        expectTypeOf(props.src).toEqualTypeOf<number>();
        expectTypeOf(props.label).toEqualTypeOf<string | undefined>();
        expectTypeOf(props.name).toEqualTypeOf<string | undefined>();
        return null;
    }
});

const FromFunction = defineExtension({
    type: "Test/FromFunction",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: ({ project }) => {
        expectTypeOf(project.name).toEqualTypeOf<string>();
        return z.object({
            src: z.string().transform(value => value.length),
            singleton: z.boolean().default(true)
        });
    },
    build: params => {
        expectTypeOf(params.singleton).toEqualTypeOf<boolean>();
        expectTypeOf(params.src).toEqualTypeOf<number>();
    },
    render: props => {
        // Parsed like a static schema's: the schema is built with the project while rendering.
        expectTypeOf(props.singleton).toEqualTypeOf<boolean>();
        expectTypeOf(props.src).toEqualTypeOf<number>();
        expectTypeOf(props.name).toEqualTypeOf<string | undefined>();
        return null;
    }
});

const WithoutSchema = defineExtension({
    type: "Test/WithoutSchema",
    tags: { runtimeContext: "project", hosting: "all" }
});

describe("extension prop types", () => {
    it("makes defaulted params optional in JSX", () => {
        const elements = [
            <Telemetry key={"telemetry"} />,
            <Static key={"static"} src={"a"} />,
            <FromFunction key={"function"} src={"a"} />,
            <WithoutSchema key={"none"} />
        ];
        expect(elements).toHaveLength(4);

        expectTypeOf<React.ComponentProps<typeof Telemetry>["enabled"]>().toEqualTypeOf<
            boolean | undefined
        >();
    });

    it("types JSX props with the schema's input", () => {
        // @ts-expect-error `src` has no default.
        const missing = <Static />;
        // @ts-expect-error `src` is a string before the transform.
        const transformed = <Static src={1} />;
        // @ts-expect-error `enabled` is a boolean.
        const wrongType = <Telemetry enabled={"yes"} />;
        expect([missing, transformed, wrongType]).toHaveLength(3);
    });
});
