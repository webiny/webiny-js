import React, { useEffect, useState } from "react";
import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { defineExtension, ExtensionInstanceModel, zodSrcPath } from "~/defineExtension/index.js";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import type { IProjectModel } from "~/abstractions/models/index.js";
import type { ProjectModel } from "~/models/index.js";
import { PathModel } from "~/models/PathModel.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

// A project on disk, so `zodSrcPath` can find `/extensions/hook.ts` in it.
const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-render-parsed-props-"));
fs.mkdirSync(path.join(projectRoot, "extensions"));
fs.writeFileSync(path.join(projectRoot, "extensions", "hook.ts"), "export default {};\n");

const project = {
    name: "test-project",
    paths: {
        rootFolder: PathModel.from(projectRoot),
        tsConfigFile: PathModel.from(path.join(projectRoot, "tsconfig.json"))
    }
} as unknown as IProjectModel;

afterAll(() => {
    fs.rmSync(projectRoot, { recursive: true, force: true });
});

const renderConfig = async (Extensions: React.ComponentType) => {
    return (await renderExtensions({ Extensions, sdkParams, project })) as Record<string, any>;
};

const validate = async (
    definition: { def: ConstructorParameters<typeof ExtensionInstanceModel>[0] },
    rendered: unknown
) => {
    const instance = new ExtensionInstanceModel(definition.def, rendered, {
        project: project as ProjectModel
    });
    await instance.validateParams();
    return instance;
};

const received: unknown[] = [];
const schemaRuns: string[] = [];

beforeEach(() => {
    received.length = 0;
    schemaRuns.length = 0;
});

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Writes what a `render` passed on, so a test can see it reached the config, and in what order.
const Sink = defineExtension({
    type: "Test/Sink",
    tags: { runtimeContext: "project", hosting: "all" },
    multiple: true,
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

// Static, with an async check: parsed while rendering like any other.
const AsyncStatic = defineExtension({
    type: "Test/AsyncStatic",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        src: z
            .string()
            .refine(async value => {
                schemaRuns.push(value);
                return value.endsWith(".ts");
            }, "Not a .ts file.")
            .transform(value => value.toUpperCase()),
        enabled: z.boolean().default(true)
    }),
    render: props => {
        received.push(props);
        return <Sink value={`${props.src}:${props.enabled}`} />;
    }
});

// Like `ApiLambdaFunction`: a schema function using `zodSrcPath`, plus a default.
const FromFunction = defineExtension({
    type: "Test/FromFunction",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: ({ project }) => {
        schemaRuns.push(project.name);
        return z.object({
            src: zodSrcPath({ project }),
            singleton: z.boolean().default(true)
        });
    },
    render: props => {
        received.push(props);
        return <Sink value={`${props.src}:${props.singleton}`} />;
    }
});

const ThrowingRefinement = defineExtension({
    type: "Test/ThrowingRefinement",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        value: z.string().refine(async () => {
            await null;
            throw new Error("Refinement failed to run.");
        })
    }),
    render: props => {
        received.push(props);
        return null;
    }
});

// Takes an array, written inline by the tests, and counts its parses.
const AsyncItems = defineExtension({
    type: "Test/AsyncItems",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        items: z.array(z.string()).refine(async items => {
            schemaRuns.push(items.join(","));
            return true;
        })
    }),
    render: props => {
        received.push(props);
        return <Sink value={props.items.join(",")} />;
    }
});

// Declares the meta prop `name` as a param, like `Aws/DefaultRegion`.
const NamedParam = defineExtension({
    type: "Test/NamedParam",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({ name: z.string() }),
    render: props => {
        received.push(props);
        return <Sink value={props.name} />;
    }
});

// Parses slower for "slow", so parses settle out of the written order.
const Delayed = defineExtension({
    type: "Test/Delayed",
    tags: { runtimeContext: "project", hosting: "all" },
    multiple: true,
    paramsSchema: z.object({
        value: z.string().refine(async value => {
            await sleep(value.startsWith("slow") ? 30 : 0);
            return true;
        })
    }),
    render: props => <Sink value={`from:${props.value}`} />
});

const Single = defineExtension({
    type: "Test/Single",
    tags: { runtimeContext: "project", hosting: "all" },
    paramsSchema: z.object({
        // Slow, so the removal below is applied long before this parse settles.
        value: z.string().refine(async value => {
            schemaRuns.push(value);
            await sleep(20);
            return true;
        })
    }),
    render: props => {
        received.push(props);
        return null;
    }
});

describe("render gets the parsed params", () => {
    it("gives `render` the defaults of omitted props, and stores the parsed params", async () => {
        const config = await renderConfig(() => <WithDefaults label="x" />);

        expect(received).toEqual([{ enabled: false, mode: "a", label: "x" }]);
        expect(config["Test/Sink"]).toEqual([{ value: "false:a" }]);
        expect(config["Test/WithDefaults"]).toEqual([{ enabled: false, mode: "a", label: "x" }]);
    });

    it("keeps the props as written over the defaults, and passes the meta props on", async () => {
        await renderConfig(() => (
            <>
                <WithDefaults name="first" enabled />
                <WithDefaults name="second" mode="b" />
            </>
        ));

        expect(received).toEqual([
            { enabled: true, mode: "a", name: "first" },
            { enabled: false, mode: "b", name: "second" }
        ]);
    });

    it("parses a static schema with an async check before calling `render`", async () => {
        const config = await renderConfig(() => <AsyncStatic src="hook.ts" />);

        expect(received).toEqual([{ src: "HOOK.TS", enabled: true }]);
        expect(config["Test/Sink"]).toEqual([{ value: "HOOK.TS:true" }]);
        expect(config["Test/AsyncStatic"]).toEqual({ src: "HOOK.TS", enabled: true });
        expect(schemaRuns).toEqual(["hook.ts"]);
    });

    it("builds a schema function with the project, runs `zodSrcPath`, and gives `render` the result", async () => {
        const config = await renderConfig(() => <FromFunction src="/extensions/hook.ts" />);

        expect(schemaRuns).toEqual(["test-project"]);
        expect(received).toEqual([{ src: "/extensions/hook.ts", singleton: true }]);
        expect(config["Test/Sink"]).toEqual([{ value: "/extensions/hook.ts:true" }]);
        expect(config["Test/FromFunction"]).toEqual({
            src: "/extensions/hook.ts",
            singleton: true
        });
    });

    it("parses a meta prop the schema declares as a param", async () => {
        const config = await renderConfig(() => <NamedParam name="eu-central-1" />);

        expect(received).toEqual([{ name: "eu-central-1" }]);
        expect(config["Test/Sink"]).toEqual([{ value: "eu-central-1" }]);
    });

    it("parses the new props when they change after a parse started", async () => {
        const Changing = () => {
            const [src, setSrc] = useState("a.ts");
            useEffect(() => setSrc("b.ts"), []);
            return <AsyncStatic src={src} />;
        };

        const config = await renderConfig(Changing);

        expect(received.at(-1)).toEqual({ src: "B.TS", enabled: true });
        expect(config["Test/Sink"]).toEqual([{ value: "B.TS:true" }]);
        expect(config["Test/AsyncStatic"]).toEqual({ src: "B.TS", enabled: true });
    });

    it("doesn't parse again when a parent re-renders with the same props written inline", async () => {
        const ReRendering = () => {
            const [, setTick] = useState(0);
            useEffect(() => setTick(1), []);
            return <AsyncItems items={["a", "b"]} />;
        };

        const config = await renderConfig(ReRendering);

        expect(schemaRuns).toEqual(["a,b"]);
        expect(received).toEqual([{ items: ["a", "b"] }]);
        expect(config["Test/Sink"]).toEqual([{ value: "a,b" }]);
    });
});

describe("params that don't parse", () => {
    it("skips `render` for invalid params, and validation reports them", async () => {
        const config = await renderConfig(() => (
            <WithDefaults enabled={"yes" as unknown as boolean} />
        ));

        expect(received).toEqual([]);
        expect(config["Test/Sink"]).toBeUndefined();

        const [rendered] = config["Test/WithDefaults"];
        await expect(validate(WithDefaults, rendered)).rejects.toThrow(
            "Validation failed for extension of type Test/WithDefaults: [enabled] Invalid input: expected boolean, received string"
        );
    });

    it("skips `render` when an async check rejects the value", async () => {
        const config = await renderConfig(() => <AsyncStatic src="hook.js" />);

        expect(received).toEqual([]);
        await expect(validate(AsyncStatic, config["Test/AsyncStatic"])).rejects.toThrow(
            "Validation failed for extension of type Test/AsyncStatic: [src] Not a .ts file."
        );
    });

    it("skips `render` when `zodSrcPath` can't find the file", async () => {
        const config = await renderConfig(() => <FromFunction src="/extensions/missing.ts" />);

        expect(received).toEqual([]);
        await expect(validate(FromFunction, config["Test/FromFunction"])).rejects.toThrow(
            "Validation failed for extension of type Test/FromFunction: [src] File not found"
        );
    });

    it("skips `render` when a check throws, and validation throws that error, with nothing unhandled", async () => {
        const unhandled: unknown[] = [];
        const onUnhandled = (reason: unknown) => unhandled.push(reason);
        process.on("unhandledRejection", onUnhandled);

        let config: Record<string, any>;
        try {
            config = await renderConfig(() => <ThrowingRefinement value="x" />);
            // Give a dangling rejection the time to be reported.
            await sleep(10);
        } finally {
            process.off("unhandledRejection", onUnhandled);
        }

        expect(received).toEqual([]);
        expect(unhandled).toEqual([]);
        await expect(validate(ThrowingRefinement, config["Test/ThrowingRefinement"])).rejects.toThrow(
            "Refinement failed to run."
        );
    });

    it("still renders the rest of the config", async () => {
        const config = await renderConfig(() => (
            <>
                <AsyncStatic src="hook.js" />
                <WithDefaults />
            </>
        ));

        expect(config["Test/Sink"]).toEqual([{ value: "false:a" }]);
    });
});

describe("order and removal", () => {
    it("keeps what `render`s output in the written order, however long each parse takes", async () => {
        const config = await renderConfig(() => (
            <>
                <Sink value="first" />
                <Delayed value="slow-1" />
                <Sink value="middle" />
                <Delayed value="fast" />
                <Delayed value="slow-2" />
                <Sink value="last" />
            </>
        ));

        expect(config["Test/Sink"]).toEqual([
            { value: "first" },
            { value: "from:slow-1" },
            { value: "middle" },
            { value: "from:fast" },
            { value: "from:slow-2" },
            { value: "last" }
        ]);
        expect(config["Test/Delayed"]).toEqual([
            { value: "slow-1" },
            { value: "fast" },
            { value: "slow-2" }
        ]);
    });

    it("removes an extension written earlier while its parse runs, without parsing or rendering the removal", async () => {
        const config = await renderConfig(() => (
            <>
                <Single value="a" />
                <Single value="removal" remove />
            </>
        ));

        expect(config["Test/Single"]).toBeUndefined();
        expect(schemaRuns).toEqual(["a"]);
        expect(received).toEqual([{ value: "a" }]);
    });
});
