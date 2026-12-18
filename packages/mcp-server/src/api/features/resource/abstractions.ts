import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IssuerUnknownError } from "@webiny/oauth/api/index.js";
import type { McpResource } from "~/api/domain/McpResource.js";

export interface IMcpResourceLocatorRequest {
    headers: Record<string, string>;
}

/**
 * The MCP endpoint's URL for a request: `<api>/mcp`, under the URL the API is reached at, which is
 * also the OAuth issuer.
 */
export interface IMcpResourceLocator {
    locate(request: IMcpResourceLocatorRequest): Promise<Result<McpResource, IssuerUnknownError>>;
}

export const McpResourceLocator = createAbstraction<IMcpResourceLocator>("Mcp/ResourceLocator");

export namespace McpResourceLocator {
    export type Interface = IMcpResourceLocator;
    export type Request = IMcpResourceLocatorRequest;
}
