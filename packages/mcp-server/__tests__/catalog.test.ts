import { describe, expect, it } from "vitest";
import { z } from "zod";
import { jsonSchema } from "ai";
import type { Container } from "@webiny/di";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { AiSdkTools } from "@webiny/api-core/features/ai/index.js";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { McpToolAfterCallEventHandler } from "~/api/features/catalog/events.js";
import { USER, createMcpTestHandler } from "./helpers/createMcpTestHandler.js";

// Every tool call published, as an audit log handler would see it.
const calls: {
    tool: string;
    tenant: string;
    grant: string;
    outcome: string;
    error: string | null;
}[] = [];

// Records construction, so a test can tell "was the handler built" apart from "was it called".
const built: string[] = [];

const greetSchema = z.object({
    name: z.string().describe("Who to greet."),
    shout: z.boolean().default(false)
});

class GreetHandlerImpl implements AiSdkToolHandler.Interface<z.infer<typeof greetSchema>> {
    constructor() {
        built.push("greet");
    }

    async execute(input: z.infer<typeof greetSchema>) {
        const greeting = `Hello, ${input.name}`;
        return { greeting: input.shout ? greeting.toUpperCase() : greeting };
    }
}

const GreetHandler = AiSdkToolHandler.createImplementation({
    implementation: GreetHandlerImpl,
    dependencies: []
});

// A tool a project registers in its own API extension: no `availableIn`, so offered everywhere.
class GreetToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "greet";
    readonly title = "Greet someone";
    readonly description = "Greets someone by name.";
    readonly inputSchema = greetSchema;
    readonly annotations = { readOnlyHint: true };
    readonly handler = GreetHandler;
}

const GreetTool = AiSdkToolDefinition.createImplementation({
    implementation: GreetToolImpl,
    dependencies: []
});

class FailingHandlerImpl implements AiSdkToolHandler.Interface {
    async execute(): Promise<never> {
        throw new Error("Model 'article' not found. Call listContentModels to see what exists.");
    }
}

const FailingHandler = AiSdkToolHandler.createImplementation({
    implementation: FailingHandlerImpl,
    dependencies: []
});

// A tool whose schema is plain JSON Schema (`jsonSchema()`), with no validator of its own.
class FailingToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "failing";
    readonly description = "Always fails.";
    readonly inputSchema = jsonSchema({
        type: "object",
        properties: { modelId: { type: "string" } }
    });
    readonly handler = FailingHandler;
}

const FailingTool = AiSdkToolDefinition.createImplementation({
    implementation: FailingToolImpl,
    dependencies: []
});

// Only for the assistant: MCP never lists it.
class AssistantOnlyToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "assistantOnly";
    readonly description = "Only the Admin assistant has this one.";
    readonly inputSchema = z.object({});
    readonly availableIn = ["assistant" as const];
    readonly handler = FailingHandler;
}

const AssistantOnlyTool = AiSdkToolDefinition.createImplementation({
    implementation: AssistantOnlyToolImpl,
    dependencies: []
});

const setup = () => {
    const handler = createMcpTestHandler({
        setup: (container: Container) => {
            container.register(GreetTool);
            container.register(FailingTool);
            container.register(AssistantOnlyTool);
            container.registerInstance(McpToolAfterCallEventHandler, {
                handle: async event => {
                    const { toolName, tenant, grant, outcome, error } = event.payload;
                    calls.push({
                        tool: toolName,
                        tenant: tenant.id,
                        grant: grant.id,
                        outcome,
                        error
                    });
                }
            });
            // `<McpServer.HiddenTools tools={[...]} />`.
            container.registerInstance(BuildParam, {
                key: "Mcp",
                value: { hiddenTools: ["createRole", "updateUserAccess"] }
            });
        }
    });
    return handler;
};

const connect = async (handler: ReturnType<typeof setup>) => {
    const { accessToken } = await handler.connect();
    handler.setPermissions(USER.id, [{ name: "*" }]);
    return accessToken;
};

describe("The MCP tool catalog", () => {
    it("lists a project's own tool next to Webiny's, with its schema as JSON Schema", async () => {
        const handler = setup();
        const token = await connect(handler);
        built.length = 0;

        const tools = await handler.listTools(token);

        const greet = tools.find(tool => tool.name === "greet")!;
        expect(greet).toMatchObject({
            title: "Greet someone",
            description: "Greets someone by name.",
            annotations: { readOnlyHint: true }
        });
        expect(greet.inputSchema).toMatchObject({
            type: "object",
            properties: {
                name: { type: "string", description: "Who to greet." },
                shout: { type: "boolean", default: false }
            },
            required: ["name"]
        });

        const failing = tools.find(tool => tool.name === "failing")!;
        expect(failing.title).toBe("failing");
        expect(failing.inputSchema).toEqual({
            type: "object",
            properties: { modelId: { type: "string" } }
        });

        // Listing builds no handler.
        expect(built).toEqual([]);
    });

    it("leaves out tools limited to the assistant and tools the project hides", async () => {
        const handler = setup();
        const token = await connect(handler);

        const names = (await handler.listTools(token)).map(tool => tool.name);

        expect(names).not.toContain("assistantOnly");
        expect(names).not.toContain("createRole");
        expect(names).not.toContain("updateUserAccess");
        // Not hidden: the rest of the security tools stay.
        expect(names).toContain("listRoles");

        const hidden = await handler.callTool(token, "createRole", { name: "x" });
        expect(hidden.error.code).toBe(-32602);
        expect(hidden.error.message).toContain('There is no tool "createRole"');
    });

    it("hides a tool from MCP only: the assistant still gets it", async () => {
        const handler = setup();
        await connect(handler);
        const root = await handler.getRootContainer();

        const toolSet = root.resolve(AiSdkTools).getToolSet();

        expect(Object.keys(toolSet)).toContain("createRole");
        expect(Object.keys(toolSet)).toContain("assistantOnly");
        expect(Object.keys(toolSet)).toContain("greet");
        // The MCP-only session tool is never the assistant's.
        expect(Object.keys(toolSet)).not.toContain("getCurrentSession");
    });

    it("runs a tool with its schema's defaults applied", async () => {
        const handler = setup();
        const token = await connect(handler);

        const response = await handler.callTool(token, "greet", { name: "Ada" });

        expect(response.result).toEqual({
            content: [{ type: "text", text: JSON.stringify({ greeting: "Hello, Ada" }) }],
            structuredContent: { greeting: "Hello, Ada" }
        });
    });

    it("refuses arguments that don't match the schema before the handler is built", async () => {
        const handler = setup();
        const token = await connect(handler);
        built.length = 0;

        const response = await handler.callTool(token, "greet", { name: 42 });

        expect(response.result.isError).toBe(true);
        expect(response.result.content[0].text).toContain('Invalid arguments for "greet"');
        expect(built).toEqual([]);
    });

    it("returns what a tool throws as an error result the model can read", async () => {
        const handler = setup();
        const token = await connect(handler);

        const response = await handler.callTool(token, "failing", { modelId: "article" });

        expect(response.result).toEqual({
            content: [
                {
                    type: "text",
                    text: "Model 'article' not found. Call listContentModels to see what exists."
                }
            ],
            isError: true
        });
    });

    it("publishes each call that reaches its tool, with the tenant and the connection, for the audit log", async () => {
        const handler = setup();
        const token = await connect(handler);
        calls.length = 0;

        await handler.callTool(token, "greet", { name: "Ada" });
        await handler.callTool(token, "failing", { modelId: "article" });
        // Refused before the tool ran: nothing to publish.
        await handler.callTool(token, "greet", { name: 42 });

        const [, payload] = token.split(".");
        const grantId = JSON.parse(Buffer.from(payload, "base64url").toString()).grant_id;
        expect(calls).toEqual([
            { tool: "greet", tenant: "root", grant: grantId, outcome: "succeeded", error: null },
            {
                tool: "failing",
                tenant: "root",
                grant: grantId,
                outcome: "failed",
                error: "Model 'article' not found. Call listContentModels to see what exists."
            }
        ]);
    });
});
