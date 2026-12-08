import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AuthenticateAccessTokenUseCase } from "@webiny/oauth/api/index.js";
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
    | Exclude<AuthenticateAccessTokenUseCase.Error, InvalidAccessTokenError>;

/**
 * Serves one request to the MCP endpoint, as the user whose token it carries, in the tenant the
 * token was granted in. MCP clients can't send `x-tenant`, so the tenant comes from the token: the
 * request enters that tenant's scope, where the token is checked (`AuthenticateAccessTokenUseCase`,
 * for the `/mcp` resource) and its user's permissions load like an Admin request's. A request
 * without a usable token fails with the challenge that tells the client how to sign in.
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
