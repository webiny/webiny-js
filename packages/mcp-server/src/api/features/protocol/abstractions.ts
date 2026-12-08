import { createAbstraction } from "@webiny/feature/api";

/**
 * Speaks MCP over Streamable HTTP for one request: `initialize`, `ping`, `tools/list` and
 * `tools/call`. Stateless: every request gets a JSON response and no session, which works on Lambda
 * behind API Gateway as well as on a server. Runs in the tenant scope and as the identity the
 * request's token was checked for.
 */
export interface IMcpProtocolServer {
    handle(request: Request): Promise<Response>;
}

export const McpProtocolServer = createAbstraction<IMcpProtocolServer>("Mcp/ProtocolServer");

export namespace McpProtocolServer {
    export type Interface = IMcpProtocolServer;
}
