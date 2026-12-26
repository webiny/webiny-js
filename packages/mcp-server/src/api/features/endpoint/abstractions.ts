import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "@webiny/oauth/api/index.js";
import type { ResolveAccessTokenGrantUseCase } from "@webiny/oauth/api/index.js";
import type { IssuerUnknownError } from "@webiny/oauth/api/index.js";
import type { InvalidAccessTokenError } from "@webiny/oauth/api/index.js";
import type { McpUnauthorizedError } from "~/api/domain/errors.js";
import type { McpHttpRequest } from "~/api/domain/McpHttpRequest.js";

export interface IServeMcpRequestParams {
    // The request's bearer token, or `null` when it carries none.
    token: string | null;
    request: McpHttpRequest;
    headers: Record<string, string>;
}

type ServeMcpRequestError =
    | McpUnauthorizedError
    | IssuerUnknownError
    | OAuthPersistenceError
    | Exclude<ResolveAccessTokenGrantUseCase.Error, InvalidAccessTokenError>;

/**
 * Serves one request to the MCP endpoint, as the user whose token it carries. MCP clients can't
 * send `x-tenant`, so the tenants come from the token's grant (`ResolveAccessTokenGrantUseCase`, for
 * the `/mcp` resource): the protocol runs in the first of them the user can still use, and each tool
 * call in the tenant it names (`McpCallScope`), where the user's permissions load like an Admin
 * request's. A request without a usable token, or whose user can use none of the grant's tenants,
 * fails with the challenge that tells the client how to sign in.
 */
export interface IServeMcpRequestUseCase {
    execute(params: IServeMcpRequestParams): Promise<Result<Response, ServeMcpRequestError>>;
}

export const ServeMcpRequestUseCase = createAbstraction<IServeMcpRequestUseCase>(
    "Mcp/ServeMcpRequestUseCase"
);

export namespace ServeMcpRequestUseCase {
    export type Interface = IServeMcpRequestUseCase;
    export type Params = IServeMcpRequestParams;
    export type Error = ServeMcpRequestError;
}
