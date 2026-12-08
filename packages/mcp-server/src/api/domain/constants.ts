// Where a project configures the endpoint: `<Api.BuildParam paramName="Mcp" value={{ ... }} />`.
export const MCP_BUILD_PARAM = "Mcp";

// The endpoint, under the API: `<api>/mcp`. Also the path its OAuth resource is registered at.
export const MCP_RESOURCE_PATH = "/mcp";

// RFC 9728: where a protected resource's metadata is, at the origin's root with its path after it.
export const PROTECTED_RESOURCE_METADATA_PATH = "/.well-known/oauth-protected-resource";

// What the server tells clients about itself in `initialize`.
export const MCP_SERVER_NAME = "webiny";
export const MCP_SERVER_TITLE = "Webiny";
export const MCP_SERVER_VERSION = "1.0.0";

/*
 * The largest request body the endpoint reads. A tool call is a few kilobytes of JSON; this leaves
 * room for small files sent inline (up to 256 KB, base64-encoded) and nothing much more.
 */
export const MCP_MAX_REQUEST_BYTES = 1024 * 1024;

// What an agent reads first, in `initialize`: where to start.
export const MCP_SERVER_INSTRUCTIONS = [
    "Tools for this Webiny project, acting as the user who connected you, in one tenant, with exactly that user's permissions.",
    "Content models are defined per project: start with listContentModels, then describeContentModel for a model's fields, before you query or write entries.",
    "Call getCurrentSession to see which user and tenant you act as, and when the connection expires."
].join(" ");
