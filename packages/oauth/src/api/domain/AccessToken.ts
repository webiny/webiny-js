/*
 * Webiny's access tokens: an ES256 JWT (RFC 9068's profile) that refers to its grant and carries
 * nothing the request could trust on its own. Every request loads the grant by `grant_id` and the
 * user's permissions by `sub`, so revoking the grant or changing the user's roles takes effect on
 * the next request.
 */

// RFC 9068 §2.1: the `typ` that tells an access token apart from an ID token.
export const ACCESS_TOKEN_TYPE = "at+jwt";

export interface AccessTokenClaims {
    iss: string;
    // The resource the token is for (RFC 8707): the API itself, which is its own authorization
    // server and so the issuer, or another resource under it such as `<api>/mcp`.
    aud: string;
    // The identity id.
    sub: string;
    // The one tenant the grant is for. A request for any other tenant is refused.
    tenant: string;
    grant_id: string;
    client_id: string;
    scope: string;
    iat: number;
    exp: number;
    jti: string;
}

/** What can be told about a token before it is verified. */
export class AccessToken {
    // Three base64url parts.
    static readonly JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

    private constructor() {}

    /** Whether a token has a JWT's shape. Says nothing about whether it's valid. */
    static hasJwtShape(token: string): boolean {
        return AccessToken.JWT_PATTERN.test(token);
    }

    /**
     * Whether a token is for the API itself: its audience is its issuer. A token for another
     * resource, such as `<api>/mcp`, is only accepted there (RFC 8707).
     */
    static isForApi(claims: AccessTokenClaims): boolean {
        return claims.aud === claims.iss;
    }

    /** Whether a decoded (not yet verified) JWT payload looks like one of Webiny's access tokens. */
    static isWebinyPayload(payload: Record<string, unknown>): boolean {
        return (
            typeof payload.grant_id === "string" &&
            typeof payload.client_id === "string" &&
            typeof payload.tenant === "string" &&
            typeof payload.sub === "string"
        );
    }
}
