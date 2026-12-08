import { BaseError } from "@webiny/feature/api";
import type { McpChallenge } from "./McpChallenge.js";

/** A request to the MCP endpoint without a token it can use. Answered with a 401 and the challenge. */
export class McpUnauthorizedError extends BaseError {
    override readonly code = "Mcp/Request/Unauthorized" as const;

    constructor(public readonly challenge: McpChallenge) {
        super({ message: challenge.description });
    }
}

/** A tool the endpoint doesn't offer: never registered, limited to the assistant, or hidden. */
export class McpUnknownToolError extends BaseError<{ name: string }> {
    override readonly code = "Mcp/Tool/Unknown" as const;

    constructor(name: string) {
        super({
            message: `There is no tool "${name}". Call tools/list for the tools this server offers.`,
            data: { name }
        });
    }
}

/**
 * A call on a connection that covers several tenants that names no tenant, or one the connection
 * doesn't cover. The tool never runs.
 */
export class McpToolTenantError extends BaseError {
    override readonly code = "Mcp/Tool/InvalidTenant" as const;

    constructor(message: string) {
        super({ message });
    }
}

/** Arguments that don't match a tool's input schema. The handler is never built for them. */
export class McpInvalidToolInputError extends BaseError<{ name: string }> {
    override readonly code = "Mcp/Tool/InvalidInput" as const;

    constructor(name: string, reason: string) {
        super({
            message: `Invalid arguments for "${name}": ${reason}`,
            data: { name }
        });
    }
}
