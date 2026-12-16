import React, { useEffect, useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { defineExtension, ExtensionInstanceModel } from "~/defineExtension/index.js";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import type { ProjectModel } from "~/models/index.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const renderConfig = async (Extensions: React.ComponentType) => {
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

const received: unknown[] = [];
const schemaContexts: unknown[] = [];

beforeEach(() => {
    received.length = 0;
    schemaContexts.length = 0;
    rejectingRuns = 0;
    itemsRuns = 0;
});

// Writes what a `render` passed on, so a test can see it reached the config.
const Sink = defineExtension({
    type: "Test/Sink",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({ value: z.string() })
});

const WithDefaults = defineExtension({
    type: "Test/WithDefaults",
    tags: { runtimeContext: "project", hosting: "all" },
    multiple: true,
    paramsSchema: z.object({
        enabled: z.boolean().default(false),
        mode: z.enum(["a", "b"]).default("a"),
        label: z.string().optional()
    }),
    render: props => {
        received.push(props);
        return <Sink value={`${props.enabled}:${props.mode}`} />;
    }
});

// Static, but with an async refinement: zod can only parse it asynchronously.
const AsyncStatic = defineExtension({
    type: "Test/AsyncStatic",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        src: z
            .string()
            .refine(async value => value.endsWith(".ts"), "Not a .ts file.")
            .transform(value => value.toUpperCase()),
        enabled: z.boolean().default(true)
    }),
    render: props => {
        received.push(props);
        return <Sink value={`${props.src}:${props.enabled}`} />;
    }
});

const ThrowingRefinement = defineExtension({
    type: "Test/ThrowingRefinement",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        value: z.string().refine(() => {
            throw new Error("Refinement failed to run.");
        })
    }),
    render: props => {
        received.push(props);
        return null;
    }
});

let rejectingRuns = 0;

// An async refinement that rejects after an `await`, as one that reads a file can.
const RejectingAsyncRefinement = defineExtension({
    type: "Test/RejectingAsyncRefinement",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        value: z.string().refine(async () => {
            rejectingRuns++;
            await null;
            throw new Error("Refinement failed to run.");
        })
    }),
    render: props => {
        received.push(props);
        return null;
    }
});

let itemsRuns = 0;

// Takes an array, written inline by the tests, and checks it asynchronously.
const AsyncItems = defineExtension({
    type: "Test/AsyncItems",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        items: z.array(z.string()).refine(async () => {
            itemsRuns++;
            return true;
        })
    }),
    render: props => {
        received.push(props);
        return <Sink value={props.items.join(",")} />;
    }
});

// Like `ApiLambdaFunction`: a schema function, so `render` gets the props as written.
const FromFunction = defineExtension({
    type: "Test/FromFunction",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: ctx => {
        schemaContexts.push(ctx);
        return z.object({
            src: z.string().transform(value => value.toUpperCase()),
            singleton: z.boolean().default(true)
        });
    },
    render: props => {
        received.push(props);
        return <Sink value={props.src} />;
    }
});

describe("render props", () => {
    it("gives `render` the defaults of omitted props", async () => {
        const config = await renderConfig(() => <WithDefaults label="x" />);

        expect(received).toEqual([{ enabled: false, mode: "a", label: "x" }]);
        expect(config["Test/Sink"]).toEqual({ value: "false:a" });
        // The config keeps the props as written. Validation parses them from there.
        expect(config["Test/WithDefaults"]).toEqual([{ label: "x" }]);
    });

    it("keeps the props as written over the defaults", async () => {
        await renderConfig(() => <WithDefaults enabled mode="b" />);

        expect(received).toEqual([{ enabled: true, mode: "b" }]);
    });

    it("passes the meta props given to the component on to `render`", async () => {
        const config = await renderConfig(() => (
            <>
                <WithDefaults name="first" />
                <WithDefaults name="second" mode="b" />
            </>
        ));

        expect(received).toEqual([
            { enabled: false, mode: "a", name: "first" },
            { enabled: false, mode: "b", name: "second" }
        ]);
        expect(config["Test/Sink"]).toEqual({ value: "false:b" });
    });

    it("parses a static schema with an async refinement before calling `render`", async () => {
        const config = await renderConfig(() => <AsyncStatic src="hook.ts" />);

        expect(received).toEqual([{ src: "HOOK.TS", enabled: true }]);
        expect(config["Test/Sink"]).toEqual({ value: "HOOK.TS:true" });
    });

    it("parses the new props when they change after an async parse started", async () => {
        const Changing = () => {
            const [src, setSrc] = useState("a.ts");
            useEffect(() => setSrc("b.ts"), []);
            return <AsyncStatic src={src} />;
        };

        const config = await renderConfig(Changing);

        expect(received.at(-1)).toEqual({ src: "B.TS", enabled: true });
        expect(config["Test/Sink"]).toEqual({ value: "B.TS:true" });
        expect(config["Test/AsyncStatic"]).toEqual({ src: "b.ts" });
    });

    it("doesn't parse again when a parent re-renders with the same props written inline", async () => {
        const ReRendering = () => {
            const [, setTick] = useState(0);
            useEffect(() => setTick(1), []);
            return <AsyncItems items={["a", "b"]} />;
        };

        const config = await renderConfig(ReRendering);

        expect(itemsRuns).toBe(1);
        expect(received).toEqual([{ items: ["a", "b"] }]);
        expect(config["Test/Sink"]).toEqual({ value: "a,b" });
    });

    it("gives `render` the props as written with a schema function, without building the schema", async () => {
        const config = await renderConfig(() => <FromFunction src="hook.ts" />);

        expect(schemaContexts).toEqual([]);
        expect(received).toEqual([{ src: "hook.ts" }]);
        expect(config["Test/Sink"]).toEqual({ value: "hook.ts" });
    });
});

describe("invalid render props", () => {
    const project = { name: "test-project" } as unknown as ProjectModel;

    it("renders with the props as written, and validation still reports them", async () => {
        const config = await renderConfig(() => (
            <WithDefaults enabled={"yes" as unknown as boolean} />
        ));

        expect(received).toEqual([{ enabled: "yes" }]);

        const [rendered] = config["Test/WithDefaults"];
        const instance = new ExtensionInstanceModel(WithDefaults.def, rendered, { project });
        await expect(instance.validateParams()).rejects.toThrow(
            "Validation failed for extension of type Test/WithDefaults: [enabled] Invalid input: expected boolean, received string"
        );
    });

    it("renders with the props as written when an async refinement rejects them", async () => {
        const config = await renderConfig(() => <AsyncStatic src="hook.js" />);

        expect(received).toEqual([{ src: "hook.js" }]);

        const instance = new ExtensionInstanceModel(AsyncStatic.def, config["Test/AsyncStatic"], {
            project
        });
        await expect(instance.validateParams()).rejects.toThrow(
            "Validation failed for extension of type Test/AsyncStatic: [src] Not a .ts file."
        );
    });

    it("renders with the props as written when an async refinement rejects after an await", async () => {
        const unhandled: unknown[] = [];
        const onUnhandled = (reason: unknown) => unhandled.push(reason);
        process.on("unhandledRejection", onUnhandled);

        try {
            await renderConfig(() => <RejectingAsyncRefinement value="x" />);
            // Give a dangling rejection the time to be reported.
            await new Promise(resolve => setTimeout(resolve, 10));
        } finally {
            process.off("unhandledRejection", onUnhandled);
        }

        expect(received).toEqual([{ value: "x" }]);
        expect(rejectingRuns).toBe(1);
        expect(unhandled).toEqual([]);
    });

    it("renders with the props as written when a refinement throws", async () => {
        await renderConfig(() => <ThrowingRefinement value="x" />);

        expect(received).toEqual([{ value: "x" }]);
    });
});
