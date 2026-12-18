import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import type { McpUnknownToolError } from "~/api/domain/errors.js";
import type { McpConnection } from "~/api/domain/McpConnection.js";

/**
 * The tools the MCP endpoint offers: every registered `AiSdkToolDefinition` available in `"mcp"`
 * (`availableIn`) and not hidden by the project's `Mcp` config. There is no separate MCP tool list:
 * a tool registered once, by Webiny or by a project extension, is offered to the Admin assistant and
 * to MCP clients alike. A tool whose own input has a `tenant` argument is left out and reported:
 * MCP reserves that name.
 *
 * Both methods take the request's connection: with several tenants every tool gets a required
 * `tenant` argument, and each call runs in the tenant it names (`McpCallScope`).
 *
 * Decorate it to change what a project offers, e.g. to leave tools out for some users.
 */
export interface IMcpToolCatalog {
    list(connection: McpConnection): Promise<Tool[]>;
    /**
     * Runs a tool as the connection's user, in the tenant the call runs in, after checking the
     * arguments against its input schema. The handler is built only for the tool called, in that
     * tenant's scope, as for the assistant. A missing or uncovered `tenant`, bad arguments, a tenant
     * the user lost access in and errors the tool throws are results with `isError`, which the model
     * reads; only an unknown tool fails.
     */
    call(
        name: string,
        args: unknown,
        connection: McpConnection
    ): Promise<Result<CallToolResult, McpUnknownToolError>>;
}

export const McpToolCatalog = createAbstraction<IMcpToolCatalog>("Mcp/ToolCatalog");

export namespace McpToolCatalog {
    export type Interface = IMcpToolCatalog;
}
