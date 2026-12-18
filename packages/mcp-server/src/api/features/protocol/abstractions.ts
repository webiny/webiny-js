import { createAbstraction } from "@webiny/feature/api";
import type { McpConnection } from "~/api/domain/McpConnection.js";

/**
 * Speaks MCP over Streamable HTTP for one request: `initialize`, `ping`, `tools/list` and
 * `tools/call`. Stateless: every request gets a JSON response and no session, which works on Lambda
 * behind API Gateway as well as on a server. Runs as the connection's user, in the first of its
 * tenants they can still use; each tool call runs in the tenant it names.
 */
export interface IMcpProtocolServer {
    handle(request: Request, connection: McpConnection): Promise<Response>;
}

export const McpProtocolServer = createAbstraction<IMcpProtocolServer>("Mcp/ProtocolServer");

export namespace McpProtocolServer {
    export type Interface = IMcpProtocolServer;
}
