import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { ClientAuthenticator } from "~/api/features/clients/abstractions.js";

/** A device authorization response (RFC 8628 §3.2). */
export interface DeviceAuthorizationResponse {
    device_code: string;
    // Shown as `BDFG-HJKL`.
    user_code: string;
    // Admin's Device page.
    verification_uri: string;
    // The Device page with the code filled in.
    verification_uri_complete: string;
    // Seconds.
    expires_in: number;
    // Seconds between polls.
    interval: number;
}

/**
 * `POST /oauth/device_authorization` (RFC 8628 §3.1): a login for a device with no browser. The
 * device shows the user code and polls `/oauth/token`; the user enters the code on Admin's
 * `/device` page and approves. A confidential client authenticates as it would at the token
 * endpoint. `issuer` is the API's URL, for the `resource` the login is for. Resolve it from root's
 * scope: the login is stored in root's.
 */
export interface IStartDeviceAuthorizationUseCase {
    execute(
        request: ClientAuthenticator.Request,
        issuer: string
    ): Promise<Result<DeviceAuthorizationResponse, OAuthProtocolError>>;
}

export const StartDeviceAuthorizationUseCase = createAbstraction<IStartDeviceAuthorizationUseCase>(
    "OAuth/StartDeviceAuthorizationUseCase"
);

export namespace StartDeviceAuthorizationUseCase {
    export type Interface = IStartDeviceAuthorizationUseCase;
    export type Response = DeviceAuthorizationResponse;
}
