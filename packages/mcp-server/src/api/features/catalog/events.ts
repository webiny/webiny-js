import { createAbstraction } from "@webiny/feature/api";
import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { Grant } from "@webiny/oauth/api/index.js";

export interface McpToolAfterCallPayload {
    toolName: string;
    // The tenant the call ran in.
    tenant: Tenant;
    // The connection the call came through: its client, user and id.
    grant: Grant;
    // "failed" when the tool threw; an error result the tool returned itself counts as "succeeded".
    outcome: "succeeded" | "failed";
    error: string | null;
}

/**
 * An MCP client ran a tool. Published in the tenant scope the call ran in, as the connection's user,
 * after the tool's handler finished, whether it succeeded or threw. Calls refused before the handler
 * ran (an unknown tool, a bad `tenant` or bad arguments) aren't published.
 */
export class McpToolAfterCallEvent extends DomainEvent<McpToolAfterCallPayload> {
    eventType = "mcp.tool.afterCall" as const;

    getHandlerAbstraction() {
        return McpToolAfterCallEventHandler;
    }
}

export const McpToolAfterCallEventHandler = createAbstraction<IEventHandler<McpToolAfterCallEvent>>(
    "Mcp/ToolAfterCallEventHandler"
);

export namespace McpToolAfterCallEventHandler {
    export type Interface = IEventHandler<McpToolAfterCallEvent>;
    export type Event = McpToolAfterCallEvent;
}
