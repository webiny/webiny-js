import { McpToolAfterCallEventHandler } from "@webiny/mcp-server/api/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RecordAuditLogUseCase } from "~/features/RecordAuditLog/abstractions.js";
import { AUDIT } from "~/config.js";

/*
 * Published in the tenant the call ran in, as the connection's user there, so the log is written
 * there, as them. A log that can't be written doesn't fail the call.
 */
class AuditLogMcpToolAfterCallHandlerImpl implements McpToolAfterCallEventHandler.Interface {
    constructor(
        private recordAuditLog: RecordAuditLogUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: McpToolAfterCallEventHandler.Event): Promise<void> {
        const { toolName, tenant, grant, outcome, error } = event.payload;
        const result = await this.recordAuditLog.execute({
            audit: AUDIT.AI.MCP_TOOL.CALL,
            message: `${grant.clientName} ran ${toolName}`,
            content: {
                after: {
                    tool: toolName,
                    tenant: tenant.id,
                    connection: grant.id,
                    client: { id: grant.clientId, name: grant.clientName },
                    outcome,
                    error
                }
            },
            entityId: toolName
        });
        if (result.isFail()) {
            this.logger.error(
                { error: result.error, tool: toolName, grantId: grant.id },
                "Could not record an audit log for an MCP tool call."
            );
        }
    }
}

export const AuditLogMcpToolAfterCallHandler = McpToolAfterCallEventHandler.createImplementation({
    implementation: AuditLogMcpToolAfterCallHandlerImpl,
    dependencies: [RecordAuditLogUseCase, Logger]
});
