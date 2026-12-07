import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Credentials } from "~/domain/Credentials.js";
import type { DeviceAuthorization } from "~/domain/DeviceAuthorization.js";
import type { LoginDeniedError } from "~/domain/errors.js";
import type { LoginExpiredError } from "~/domain/errors.js";
import type { NetworkError } from "~/domain/errors.js";
import type { OAuthServerError } from "~/domain/errors.js";

type ServerError = OAuthServerError | NetworkError;

interface ExchangeCodeParams {
    tokenEndpoint: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
}

// One poll of the token endpoint during a device login (RFC 8628 §3.5).
export type DevicePoll =
    | { status: "pending" }
    | { status: "slowDown" }
    | { status: "approved"; credentials: Credentials };

/** Webiny's OAuth endpoints, as the public `webinyctl` client calls them. */
export interface IOAuthServerClient {
    exchangeCode(params: ExchangeCodeParams): Promise<Result<Credentials, ServerError>>;
    // `invalid_grant` means the grant has ended: revoked, expired, or the token was reused.
    refresh(tokenEndpoint: string, refreshToken: string): Promise<Result<Credentials, ServerError>>;
    startDeviceAuthorization(endpoint: string): Promise<Result<DeviceAuthorization, ServerError>>;
    pollDeviceAuthorization(
        tokenEndpoint: string,
        device: DeviceAuthorization
    ): Promise<Result<DevicePoll, ServerError | LoginDeniedError | LoginExpiredError>>;
    // RFC 7009: revoking the refresh token ends the whole grant.
    revoke(endpoint: string, refreshToken: string): Promise<Result<void, ServerError>>;
}

export const OAuthServerClient = createAbstraction<IOAuthServerClient>("Ctl/OAuthServerClient");

export namespace OAuthServerClient {
    export type Interface = IOAuthServerClient;
    export type Error = ServerError;
    export type Poll = DevicePoll;
}
