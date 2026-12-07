import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Result } from "@webiny/feature/api";
import { ACCESS_TOKEN_TYPE, AccessToken } from "~/api/domain/AccessToken.js";
import type { AccessTokenClaims } from "~/api/domain/AccessToken.js";
import { SIGNING_ALGORITHM } from "~/api/domain/constants.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { SigningKeys } from "~/api/features/signingKeys/abstractions.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { AccessTokens } from "./abstractions.js";
import { PublicKeyCache } from "./abstractions.js";

const toSeconds = (ms: number): number => {
    return Math.floor(ms / 1000);
};

class JwtAccessTokensImpl implements AccessTokens.Interface {
    constructor(
        private signingKeys: SigningKeys.Interface,
        private config: OAuthConfig.Interface,
        private publicKeys: PublicKeyCache.Interface
    ) {}

    async issue(params: Parameters<AccessTokens.Interface["issue"]>[0]) {
        const key = await this.signingKeys.getCurrent();
        if (key.isFail()) {
            return Result.fail(key.error);
        }

        const { grant, issuer, now } = params;
        const iat = toSeconds(now);
        const exp = Math.min(iat + this.config.lifetimes.accessToken, toSeconds(grant.expiresAt));

        const claims: AccessTokenClaims = {
            iss: issuer,
            aud: grant.audience(issuer),
            sub: grant.identity.id,
            tenant: grant.tenant,
            grant_id: grant.id,
            client_id: grant.clientId,
            scope: grant.scope,
            iat,
            exp,
            jti: crypto.randomUUID()
        };

        const privateKey = crypto.createPrivateKey({
            key: { ...key.value.privateJwk },
            format: "jwk"
        });
        const token = jwt.sign(claims, privateKey, {
            algorithm: SIGNING_ALGORITHM,
            keyid: key.value.kid,
            header: { alg: SIGNING_ALGORITHM, typ: ACCESS_TOKEN_TYPE, kid: key.value.kid }
        });

        return Result.ok({ token, expiresAt: exp });
    }

    async verify(token: string, options: { ignoreExpiration?: boolean } = {}) {
        const decoded = jwt.decode(token, { complete: true });
        if (!decoded || typeof decoded.payload === "string") {
            return Result.fail(new InvalidAccessTokenError("The access token is malformed."));
        }

        const { header } = decoded;
        if (header.alg !== SIGNING_ALGORITHM || header.typ !== ACCESS_TOKEN_TYPE || !header.kid) {
            return Result.fail(new InvalidAccessTokenError("This is not a Webiny access token."));
        }

        const keys = await this.signingKeys.listPublic();
        if (keys.isFail()) {
            return Result.fail(keys.error);
        }
        const jwk = keys.value.find(key => key.kid === header.kid);
        if (!jwk) {
            return Result.fail(
                new InvalidAccessTokenError("The access token was signed with an unknown key.")
            );
        }

        let payload: string | jwt.JwtPayload;
        try {
            const publicKey = this.publicKeys.get(jwk);
            payload = jwt.verify(token, publicKey, {
                algorithms: [SIGNING_ALGORITHM],
                ignoreExpiration: options.ignoreExpiration ?? false
            });
        } catch (error) {
            const expired = error instanceof jwt.TokenExpiredError;
            const message = expired
                ? "The access token has expired."
                : `The access token is not valid: ${(error as Error).message}`;
            return Result.fail(new InvalidAccessTokenError(message, expired));
        }

        if (typeof payload === "string" || !AccessToken.isWebinyPayload(payload)) {
            return Result.fail(new InvalidAccessTokenError("The access token is missing claims."));
        }
        return Result.ok(payload as unknown as AccessTokenClaims);
    }
}

export const JwtAccessTokens = AccessTokens.createImplementation({
    implementation: JwtAccessTokensImpl,
    dependencies: [SigningKeys, OAuthConfig, PublicKeyCache]
});
