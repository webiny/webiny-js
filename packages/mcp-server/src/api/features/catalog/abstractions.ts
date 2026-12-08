import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import type { McpUnknownToolError } from "~/api/domain/errors.js";

/**
 * The tools the MCP endpoint offers: every registered `AiSdkToolDefinition` available in `"mcp"`
 * (`availableIn`) and not hidden by the project's `Mcp` config. There is no separate MCP tool list:
 * a tool registered once, by Webiny or by a project extension, is offered to the Admin assistant and
 * to MCP clients alike.
 *
 * Decorate it to change what a project offers, e.g. to leave tools out for some users.
 */
export interface IMcpToolCatalog {
    list(): Promise<Tool[]>;
    /**
     * Runs a tool as the request's user, after checking the arguments against its input schema. The
     * handler is built only for the tool called, as for the assistant. Bad arguments and errors the
     * tool throws are results with `isError`, which the model reads; only an unknown tool fails.
     */
    call(name: string, args: unknown): Promise<Result<CallToolResult, McpUnknownToolError>>;
}

export const McpToolCatalog = createAbstraction<IMcpToolCatalog>("Mcp/ToolCatalog");

export namespace McpToolCatalog {
    export type Interface = IMcpToolCatalog;
}
