import jwt from "jsonwebtoken";
import { ResourceIndicator } from "./ResourceIndicator.js";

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
     * Whether a token is for the resource at `path` under its issuer (RFC 8707): `""` is the API
     * itself, whose tokens' audience is their issuer; `"/mcp"` is `<api>/mcp`. A token is accepted
     * only by the resource it is for. Works on claims not yet verified too, to tell whose token it
     * is; only a verified token's answer can be trusted.
     */
    static isFor(claims: object, path: string): boolean {
        const aud = "aud" in claims ? claims.aud : undefined;
        const iss = "iss" in claims ? claims.iss : undefined;
        if (typeof aud !== "string" || typeof iss !== "string") {
            return false;
        }
        const audience = ResourceIndicator.parse(aud);
        if (audience.isFail()) {
            return false;
        }
        return ResourceIndicator.under(iss, path).is(audience.value);
    }

    /**
     * The tenant a token says it was granted in, read without verifying it: only to pick the tenant
     * to verify it in. `null` when it isn't one of Webiny's tokens.
     */
    static unverifiedTenant(token: string): string | null {
        const payload = jwt.decode(token);
        if (!payload || typeof payload === "string" || !AccessToken.isWebinyPayload(payload)) {
            return null;
        }
        return payload.tenant;
    }

    /** Whether a decoded (not yet verified) JWT payload looks like one of Webiny's access tokens. */
    static isWebinyPayload(
        payload: Record<string, unknown>
    ): payload is Record<string, unknown> & Pick<AccessTokenClaims, "tenant" | "sub"> {
        return (
            typeof payload.grant_id === "string" &&
            typeof payload.client_id === "string" &&
            typeof payload.tenant === "string" &&
            typeof payload.sub === "string"
        );
    }
}
