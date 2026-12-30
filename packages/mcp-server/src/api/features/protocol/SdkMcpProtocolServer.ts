import { MCP_MAX_REQUEST_BYTES } from "~/api/domain/constants.js";
import { MCP_SERVER_INSTRUCTIONS } from "~/api/domain/constants.js";
import { MCP_SERVER_NAME } from "~/api/domain/constants.js";
import { MCP_SERVER_TITLE } from "~/api/domain/constants.js";
import { MCP_SERVER_VERSION } from "~/api/domain/constants.js";
import type { McpConnection } from "~/api/domain/McpConnection.js";
import { McpToolCatalog } from "~/api/features/catalog/abstractions.js";
import { McpProtocolServer } from "./abstractions.js";

/**
 * The MCP SDK's low-level `Server` on its web-standard Streamable HTTP transport, one of each per
 * request: with no session there is nothing to keep between requests. The SDK loads on the first MCP
 * request, so it adds nothing to the API's startup.
 */
class SdkMcpProtocolServerImpl implements McpProtocolServer.Interface {
    constructor(private catalog: McpToolCatalog.Interface) {}

    async handle(request: Request, connection: McpConnection): Promise<Response> {
        const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
        const { WebStandardStreamableHTTPServerTransport } =
            await import("@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js");
        const { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError } =
            await import("@modelcontextprotocol/sdk/types.js");

        const server = new Server(
            { name: MCP_SERVER_NAME, title: MCP_SERVER_TITLE, version: MCP_SERVER_VERSION },
            { capabilities: { tools: {} }, instructions: MCP_SERVER_INSTRUCTIONS }
        );

        server.setRequestHandler(ListToolsRequestSchema, async () => {
            return { tools: await this.catalog.list(connection) };
        });

        server.setRequestHandler(CallToolRequestSchema, async call => {
            const { name } = call.params;
            const result = await this.catalog.call(name, call.params.arguments, connection);
            if (result.isFail()) {
                throw new McpError(ErrorCode.InvalidParams, result.error.message);
            }
            return result.value;
        });

        const transport = new WebStandardStreamableHTTPServerTransport({
            // No session: every request stands alone.
            sessionIdGenerator: undefined,
            // One JSON response per request, never an event stream: API Gateway can't stream.
            enableJsonResponse: true,
            maxRequestBodySize: MCP_MAX_REQUEST_BYTES
        });

        await server.connect(transport);
        try {
            return await transport.handleRequest(request);
        } finally {
            await server.close();
        }
    }
}

export const SdkMcpProtocolServer = McpProtocolServer.createImplementation({
    implementation: SdkMcpProtocolServerImpl,
    dependencies: [McpToolCatalog]
});
