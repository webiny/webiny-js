import { Result } from "@webiny/feature/api";
import { asSchema } from "ai";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import type { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { McpInvalidToolInputError } from "./errors.js";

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

    /** The tool as `tools/list` lists it. */
    async describe(): Promise<Tool> {
        const jsonSchema = await asSchema(this.definition.inputSchema).jsonSchema;
        const tool: Tool = {
            name: this.definition.name,
            title: this.definition.title ?? this.definition.name,
            description: this.definition.description,
            // MCP requires an object schema; every tool's input is an object of named arguments.
            inputSchema: { ...jsonSchema, type: "object" } as Tool["inputSchema"]
        };
        if (this.definition.annotations) {
            tool.annotations = { ...this.definition.annotations };
        }
        return tool;
    }

    /**
     * The arguments checked against the tool's input schema, as the AI SDK checks them for the
     * assistant, with the schema's defaults and transforms applied. A schema without a validator
     * (a bare `jsonSchema()`) takes them as they are.
     */
    async parseInput(args: unknown): Promise<Result<unknown, McpInvalidToolInputError>> {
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
