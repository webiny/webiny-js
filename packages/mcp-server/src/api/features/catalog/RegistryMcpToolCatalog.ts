import { Result } from "@webiny/feature/api";
import { AiSdkToolAvailability } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandlerResolver } from "@webiny/api-core/features/ai/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { McpUnknownToolError } from "~/api/domain/errors.js";
import type { McpConnection } from "~/api/domain/McpConnection.js";
import { TENANT_ARGUMENT } from "~/api/domain/McpTenantArgument.js";
import { McpTool } from "~/api/domain/McpTool.js";
import { McpToolResult } from "~/api/domain/McpToolResult.js";
import { McpCallScope } from "~/api/features/callScope/abstractions.js";
import { McpConfig } from "~/api/features/config/abstractions.js";
import { McpToolCatalog } from "./abstractions.js";
import { McpToolAfterCallEvent } from "./events.js";

class RegistryMcpToolCatalogImpl implements McpToolCatalog.Interface {
    private readonly candidates: McpTool[];

    constructor(
        definitions: AiSdkToolDefinition.Interface[],
        private callScope: McpCallScope.Interface,
        config: McpConfig.Interface,
        private logger: Logger.Interface
    ) {
        this.candidates = definitions
            .filter(definition => {
                return (
                    AiSdkToolAvailability.of(definition).isAvailableIn("mcp") &&
                    !config.hides(definition.name)
                );
            })
            .map(definition => McpTool.from(definition));
    }

    async list(connection: McpConnection) {
        const offered = await Promise.all(this.candidates.map(tool => this.offers(tool)));
        const tools = this.candidates.filter((_tool, index) => offered[index]);
        return Promise.all(tools.map(tool => tool.describe(connection)));
    }

    async call(name: string, args: unknown, connection: McpConnection) {
        const tool = this.candidates.find(candidate => candidate.name === name);
        if (!tool || !(await this.offers(tool))) {
            return Result.fail(new McpUnknownToolError(name));
        }

        const target = connection.target(args ?? {});
        if (target.isFail()) {
            return Result.ok(McpToolResult.fromError(target.error).toCallToolResult());
        }

        const input = await tool.parseInput(target.value.args);
        if (input.isFail()) {
            return Result.ok(McpToolResult.fromError(input.error).toCallToolResult());
        }

        try {
            const tenant = target.value.tenant;
            const output = await this.callScope.run(connection, tenant, async scope => {
                const handler = scope.resolve(AiSdkToolHandlerResolver).resolve(tool.handler);
                // In the call's tenant, as the connection's user there, for its audit log.
                const events = scope.resolve(EventPublisher);
                const called = { toolName: tool.name, tenant, grant: connection.grant };
                try {
                    const value = await handler.execute(input.value);
                    await events.publish(
                        new McpToolAfterCallEvent({ ...called, outcome: "succeeded", error: null })
                    );
                    return value;
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    await events.publish(
                        new McpToolAfterCallEvent({ ...called, outcome: "failed", error: message })
                    );
                    throw error;
                }
            });
            if (output.isFail()) {
                return Result.ok(McpToolResult.fromError(output.error).toCallToolResult());
            }
            return Result.ok(McpToolResult.fromOutput(output.value).toCallToolResult());
        } catch (error) {
            return Result.ok(McpToolResult.fromError(error).toCallToolResult());
        }
    }

    /*
     * `tenant` is MCP's own argument on a connection that covers several tenants, so a tool that
     * defines it itself can't be offered: it is left out and reported.
     */
    private async offers(tool: McpTool): Promise<boolean> {
        if (!(await tool.definesInput(TENANT_ARGUMENT))) {
            return true;
        }
        this.logger.error(
            { tool: tool.name },
            `The tool "${tool.name}" defines its own "${TENANT_ARGUMENT}" input, which MCP reserves for the tenant a call runs in. It is left out of MCP; rename the input to offer it.`
        );
        return false;
    }
}

export const RegistryMcpToolCatalog = McpToolCatalog.createImplementation({
    implementation: RegistryMcpToolCatalogImpl,
    dependencies: [[AiSdkToolDefinition, { multiple: true }], McpCallScope, McpConfig, Logger]
});
