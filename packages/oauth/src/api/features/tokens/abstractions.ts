import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { ClientAuthenticator } from "~/api/features/clients/abstractions.js";

/** A successful token response (RFC 6749 §5.1). */
export interface TokenResponse {
    access_token: string;
    token_type: "Bearer";
    // Seconds.
    expires_in: number;
    refresh_token: string;
    scope: string;
    // The tenants the grant covers: a GraphQL client sends one of them as `x-tenant`.
    tenants: string[];
}

/**
 * Hands out a fresh access token and refresh token for a usable grant, and records the grant as
 * used. The refresh token lives as long as the grant. Works on the records of the scope it is
 * resolved in: root's.
 */
export interface IGrantTokens {
    issue(grant: Grant, issuer: string): Promise<Result<TokenResponse, OAuthProtocolError>>;
}

export const GrantTokens = createAbstraction<IGrantTokens>("OAuth/GrantTokens");

export namespace GrantTokens {
    export type Interface = IGrantTokens;
    export type Response = TokenResponse;
}

export type TokenRequestParams = Record<string, string>;

/**
 * One grant type of `POST /oauth/token`. The route picks the one whose `grantType` the request
 * names. Every answer that isn't tokens is an `OAuthProtocolError`. Resolve it from root's scope:
 * the records it reads are root's.
 */
export interface ITokenGrantHandler {
    readonly grantType: string;
    handle(
        client: OAuthClient,
        params: TokenRequestParams,
        issuer: string
    ): Promise<Result<TokenResponse, OAuthProtocolError>>;
}

export const TokenGrantHandler = createAbstraction<ITokenGrantHandler>("OAuth/TokenGrantHandler");

export namespace TokenGrantHandler {
    export type Interface = ITokenGrantHandler;
    export type Params = TokenRequestParams;
    export type Response = TokenResponse;
}

export interface IExchangeTokenUseCase {
    execute(
        request: ClientAuthenticator.Request,
        issuer: string
    ): Promise<Result<TokenResponse, OAuthProtocolError>>;
}

/**
 * `POST /oauth/token`: authenticates the client (its secret, for a confidential one), then hands
 * the request to the `TokenGrantHandler` of its `grant_type`. Resolve it from root's scope.
 */
export const ExchangeTokenUseCase = createAbstraction<IExchangeTokenUseCase>(
    "OAuth/ExchangeTokenUseCase"
);

export namespace ExchangeTokenUseCase {
    export type Interface = IExchangeTokenUseCase;
    export type Request = ClientAuthenticator.Request;
    export type Response = TokenResponse;
}
