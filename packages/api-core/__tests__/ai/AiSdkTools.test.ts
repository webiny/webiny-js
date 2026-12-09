import { describe, it, expect } from "vitest";
import { z } from "zod";
import { Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import { AiSdkToolDefinition, AiSdkToolHandler, AiSdkTools } from "~/features/ai/index.js";
import { AiSdkToolHandlerResolver } from "~/features/ai/AiSdkToolHandlerResolver.js";
import { AiSdkTools as AiSdkToolsImpl } from "~/features/ai/AiSdkTools.js";

type ToolSet = ReturnType<AiSdkTools.Interface["getToolSet"]>;

const inputSchema = z.object({ value: z.string().optional() });

/** Records construction, so a test can tell "was it built" apart from "was it called". */
const built: string[] = [];

class FirstHandlerImpl implements AiSdkToolHandler.Interface {
    constructor() {
        built.push("first");
    }

    async execute(input: { value?: string }) {
        return `first:${input.value ?? ""}`;
    }
}

const FirstHandler = AiSdkToolHandler.createImplementation({
    implementation: FirstHandlerImpl,
    dependencies: []
});

class SecondHandlerImpl implements AiSdkToolHandler.Interface {
    constructor() {
        built.push("second");
    }

    async execute(input: { value?: string }) {
        return `second:${input.value ?? ""}`;
    }
}

const SecondHandler = AiSdkToolHandler.createImplementation({
    implementation: SecondHandlerImpl,
    dependencies: []
});

class FirstToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "first";
    readonly description = "The first tool.";
    readonly inputSchema = inputSchema;
    readonly handler = FirstHandler;
}

const FirstTool = AiSdkToolDefinition.createImplementation({
    implementation: FirstToolImpl,
    dependencies: []
});

class SecondToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "second";
    readonly description = "The second tool.";
    readonly inputSchema = inputSchema;
    readonly handler = SecondHandler;
}

const SecondTool = AiSdkToolDefinition.createImplementation({
    implementation: SecondToolImpl,
    dependencies: []
});

class ReadOnlyToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "readOnly";
    readonly description = "A tool that only reads.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true };
    readonly handler = FirstHandler;
}

const ReadOnlyTool = AiSdkToolDefinition.createImplementation({
    implementation: ReadOnlyToolImpl,
    dependencies: []
});

class WritingToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "writing";
    readonly description = "A tool that says it writes.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false, destructiveHint: true };
    readonly handler = SecondHandler;
}

const WritingTool = AiSdkToolDefinition.createImplementation({
    implementation: WritingToolImpl,
    dependencies: []
});

class McpOnlyToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "mcpOnly";
    readonly description = "A tool only MCP clients are offered.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true };
    readonly availableIn = ["mcp" as const];
    readonly handler = FirstHandler;
}

const McpOnlyTool = AiSdkToolDefinition.createImplementation({
    implementation: McpOnlyToolImpl,
    dependencies: []
});

class EverywhereToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "everywhere";
    readonly description = "A tool that names both surfaces.";
    readonly inputSchema = inputSchema;
    readonly availableIn = ["assistant" as const, "mcp" as const];
    readonly handler = SecondHandler;
}

const EverywhereTool = AiSdkToolDefinition.createImplementation({
    implementation: EverywhereToolImpl,
    dependencies: []
});

const setup = (options?: AiSdkTools.Options): ToolSet => {
    built.length = 0;

    const container = new Container();
    container.registerInstance(RequestContainer, container);
    container.register(AiSdkToolHandlerResolver);
    container.register(FirstTool);
    container.register(SecondTool);
    container.register(ReadOnlyTool);
    container.register(WritingTool);
    container.register(McpOnlyTool);
    container.register(EverywhereTool);
    container.register(AiSdkToolsImpl);

    return container.resolve(AiSdkTools).getToolSet(options);
};

const callTool = (toolSet: ToolSet, name: string) => {
    const tool = toolSet[name];
    const execute = tool?.execute;

    if (!execute) {
        throw new Error(`Tool "${name}" is missing from the tool set.`);
    }

    return (input: unknown) => execute(input, { toolCallId: "1", messages: [] });
};

describe("AiSdkTools", () => {
    it("builds the tool set without constructing any handler", () => {
        const toolSet = setup();

        expect(Object.keys(toolSet).sort()).toEqual([
            "everywhere",
            "first",
            "readOnly",
            "second",
            "writing"
        ]);
        expect(built).toEqual([]);
    });

    it("constructs a handler only when its own tool is called", async () => {
        const toolSet = setup();

        const result = await callTool(toolSet, "first")({ value: "x" });

        expect(result).toBe("first:x");
        // Not ["first", "second"]: calling one tool must not drag the other's dependencies in.
        expect(built).toEqual(["first"]);
    });

    it("routes each tool to its own handler", async () => {
        const toolSet = setup();

        const first = await callTool(toolSet, "first")({ value: "a" });
        const second = await callTool(toolSet, "second")({ value: "b" });

        expect([first, second]).toEqual(["first:a", "second:b"]);
    });

    it("offers only the tools declared read-only when asked for those", () => {
        const toolSet = setup({ readOnly: true });

        // "first" and "second" declare nothing, which counts as writing.
        expect(Object.keys(toolSet)).toEqual(["readOnly"]);
    });

    it("leaves out a tool offered only to MCP clients, and keeps one that names the assistant", () => {
        const toolSet = setup();

        expect(toolSet.mcpOnly).toBeUndefined();
        expect(toolSet.everywhere).toBeDefined();
        // Read-only or not, an MCP-only tool is never the assistant's.
        expect(Object.keys(setup({ readOnly: true }))).toEqual(["readOnly"]);
    });
});
