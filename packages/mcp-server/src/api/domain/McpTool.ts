import { Result } from "@webiny/feature/api";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import type { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { McpInvalidToolInputError } from "./errors.js";
import type { McpConnection } from "./McpConnection.js";

type JsonInputSchema = Tool["inputSchema"];

/*
 * Each input schema as JSON Schema, worked out once per process: tools declare their schema once,
 * at module level, so the same object comes back in every request's tool definitions.
 */
const jsonInputSchemas = new WeakMap<object, Promise<JsonInputSchema>>();

const toJsonInputSchema = async (
    inputSchema: AiSdkToolDefinition.Interface["inputSchema"]
): Promise<JsonInputSchema> => {
    const { asSchema } = await import("ai");
    const jsonSchema = await asSchema(inputSchema).jsonSchema;
    // MCP requires an object schema; every tool's input is an object of named arguments.
    return { ...jsonSchema, type: "object" } as JsonInputSchema;
};

/**
 * A registered `AiSdkToolDefinition` as an MCP tool. The definition is the one the Admin assistant
 * gets, so the tool is described and checked the same way on both sides: its name, title,
 * description and annotations go out as they are, and its input schema, zod or `jsonSchema()`,
 * becomes JSON Schema.
 */
export class McpTool {
    private constructor(private readonly definition: AiSdkToolDefinition.Interface) {}

    static from(definition: AiSdkToolDefinition.Interface): McpTool {
        return new McpTool(definition);
    }

    get name(): string {
        return this.definition.name;
    }

    get handler(): AiSdkToolDefinition.Interface["handler"] {
        return this.definition.handler;
    }

    /** The tool as `tools/list` lists it to `connection`: with a `tenant` argument when it takes one. */
    async describe(connection: McpConnection): Promise<Tool> {
        const inputSchema = await this.inputSchema();
        const tool: Tool = {
            name: this.definition.name,
            title: this.definition.title ?? this.definition.name,
            description: this.definition.description,
            inputSchema: connection.describeInput(inputSchema)
        };
        if (this.definition.annotations) {
            tool.annotations = { ...this.definition.annotations };
        }
        return tool;
    }

    /** Whether the tool's own input has an argument named `name`. */
    async definesInput(name: string): Promise<boolean> {
        const inputSchema = await this.inputSchema();
        return !!inputSchema.properties && name in inputSchema.properties;
    }

    // The tool's own input schema as JSON Schema.
    private inputSchema(): Promise<JsonInputSchema> {
        const inputSchema = this.definition.inputSchema;
        let jsonSchema = jsonInputSchemas.get(inputSchema);
        if (!jsonSchema) {
            jsonSchema = toJsonInputSchema(inputSchema);
            jsonInputSchemas.set(inputSchema, jsonSchema);
            // A failed conversion isn't kept, so the next request tries again.
            jsonSchema.catch(() => jsonInputSchemas.delete(inputSchema));
        }
        return jsonSchema;
    }

    /**
     * The arguments checked against the tool's input schema, as the AI SDK checks them for the
     * assistant, with the schema's defaults and transforms applied. A schema without a validator
     * (a bare `jsonSchema()`) takes them as they are.
     */
    async parseInput(args: unknown): Promise<Result<unknown, McpInvalidToolInputError>> {
        const { asSchema } = await import("ai");
        const schema = asSchema(this.definition.inputSchema);
        if (!schema.validate) {
            return Result.ok(args);
        }

        const validated = await schema.validate(args);
        if (validated.success) {
            return Result.ok(validated.value);
        }
        return Result.fail(new McpInvalidToolInputError(this.name, validated.error.message));
    }
}
