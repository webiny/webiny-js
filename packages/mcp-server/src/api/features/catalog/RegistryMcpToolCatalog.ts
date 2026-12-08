import { Result } from "@webiny/feature/api";
import { AiSdkToolAvailability } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandlerResolver } from "@webiny/api-core/features/ai/index.js";
import { McpUnknownToolError } from "~/api/domain/errors.js";
import { McpTool } from "~/api/domain/McpTool.js";
import { McpToolResult } from "~/api/domain/McpToolResult.js";
import { McpConfig } from "~/api/features/config/abstractions.js";
import { McpToolCatalog } from "./abstractions.js";

class RegistryMcpToolCatalogImpl implements McpToolCatalog.Interface {
    private readonly tools: McpTool[];

    constructor(
        definitions: AiSdkToolDefinition.Interface[],
        private resolver: AiSdkToolHandlerResolver.Interface,
        config: McpConfig.Interface
    ) {
        this.tools = definitions
            .filter(definition => {
                return (
                    AiSdkToolAvailability.of(definition).isAvailableIn("mcp") &&
                    !config.hides(definition.name)
                );
            })
            .map(definition => McpTool.from(definition));
    }

    list() {
        return Promise.all(this.tools.map(tool => tool.describe()));
    }

    async call(name: string, args: unknown) {
        const tool = this.tools.find(candidate => candidate.name === name);
        if (!tool) {
            return Result.fail(new McpUnknownToolError(name));
        }

        const input = await tool.parseInput(args ?? {});
        if (input.isFail()) {
            return Result.ok(McpToolResult.fromError(input.error).toCallToolResult());
        }

        try {
            const output = await this.resolver.resolve(tool.handler).execute(input.value);
            return Result.ok(McpToolResult.fromOutput(output).toCallToolResult());
        } catch (error) {
            return Result.ok(McpToolResult.fromError(error).toCallToolResult());
        }
    }
}

export const RegistryMcpToolCatalog = McpToolCatalog.createImplementation({
    implementation: RegistryMcpToolCatalogImpl,
    dependencies: [[AiSdkToolDefinition, { multiple: true }], AiSdkToolHandlerResolver, McpConfig]
});
