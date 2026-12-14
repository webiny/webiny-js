import { OAuthResource } from "@webiny/oauth/api/index.js";
import { MCP_RESOURCE_PATH } from "~/api/domain/constants.js";

/*
 * `<api>/mcp`, so the authorization server issues tokens for it (RFC 8707). Registered only while
 * MCP is on, so a deployment with it off refuses `resource=<api>/mcp`.
 */
class McpOAuthResourceImpl implements OAuthResource.Interface {
    readonly path = MCP_RESOURCE_PATH;
    readonly name = "MCP server";
}

export const McpOAuthResource = OAuthResource.createImplementation({
    implementation: McpOAuthResourceImpl,
    dependencies: []
});
