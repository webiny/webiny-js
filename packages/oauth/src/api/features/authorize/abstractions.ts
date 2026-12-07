import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";

export interface StartAuthorizationRedirect {
    // Where the browser goes next: Admin's consent screen, or the client with an error.
    location: string;
}

/**
 * `GET /oauth/authorize` (RFC 6749 §4.1.1 with PKCE). A valid request is stored for 10 minutes and
 * the browser is sent to Admin, `<admin>/oauth/authorize?request=<id>`, where the user signs in and
 * approves or denies it.
 *
 * Until the client and its redirect URI check out, an error is answered to the browser and never
 * sent to the redirect URI (RFC 6749 §4.1.2.1): that's the `fail` side. After that, an error goes
 * back to the client like an answer would, as `location`.
 *
 * Resolve it from root's scope: the request is stored in root's.
 */
export interface IStartAuthorizationUseCase {
    execute(
        query: Record<string, string>,
        issuer: string
    ): Promise<Result<StartAuthorizationRedirect, OAuthProtocolError>>;
}

export const StartAuthorizationUseCase = createAbstraction<IStartAuthorizationUseCase>(
    "OAuth/StartAuthorizationUseCase"
);

export namespace StartAuthorizationUseCase {
    export type Interface = IStartAuthorizationUseCase;
    export type Redirect = StartAuthorizationRedirect;
}
