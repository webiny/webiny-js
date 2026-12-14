import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { MCP_RESOURCE_PATH } from "~/api/domain/constants.js";

/**
 * `GET` and `DELETE /mcp`. The endpoint is stateless: it opens no event stream for the server to
 * write to (`GET`) and keeps no session to end (`DELETE`). The Streamable HTTP transport tells a
 * client so with a 405, and the client carries on with `POST` alone.
 */
class McpMethodNotAllowedRouteImpl implements HttpRouteHandler.Interface {
    async handle(_request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        return response
            .status(405)
            .header("allow", "POST")
            .header("cache-control", "no-store")
            .json({
                error: "method_not_allowed",
                error_description: "This MCP server takes POST only."
            });
    }
}

export const McpMethodNotAllowedRoute = HttpRouteHandler.createImplementation({
    implementation: McpMethodNotAllowedRouteImpl,
    dependencies: []
});

class McpGetRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "mcp-get";
    readonly method = "GET";
    readonly path = MCP_RESOURCE_PATH;
    readonly handler = McpMethodNotAllowedRoute;
}

export const McpGetRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: McpGetRouteDefinitionImpl,
    dependencies: []
});

class McpDeleteRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "mcp-delete";
    readonly method = "DELETE";
    readonly path = MCP_RESOURCE_PATH;
    readonly handler = McpMethodNotAllowedRoute;
}

export const McpDeleteRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: McpDeleteRouteDefinitionImpl,
    dependencies: []
});
