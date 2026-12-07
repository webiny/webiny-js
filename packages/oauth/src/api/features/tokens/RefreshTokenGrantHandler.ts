import { Result } from "@webiny/feature/api";
import { REFRESH_TOKEN_GRANT } from "~/api/domain/constants.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { RefreshTokenRepository } from "~/api/features/refreshTokens/abstractions.js";
import { GrantRevoker } from "~/api/features/revocation/abstractions.js";
import { GrantTokens, TokenGrantHandler } from "./abstractions.js";

/**
 * `grant_type=refresh_token` (RFC 6749 §6), with rotation: every refresh hands out a new refresh
 * token and retires the one presented (OAuth 2.1 §4.3.1). A retired token presented again means two
 * parties hold the grant's tokens, so the whole grant is revoked.
 */
class RefreshTokenGrantHandlerImpl implements TokenGrantHandler.Interface {
    readonly grantType = REFRESH_TOKEN_GRANT;

    constructor(
        private refreshTokens: RefreshTokenRepository.Interface,
        private grants: GrantRepository.Interface,
        private revoker: GrantRevoker.Interface,
        private grantTokens: GrantTokens.Interface
    ) {}

    async handle(client: OAuthClient, params: TokenGrantHandler.Params, issuer: string) {
        const token = params.refresh_token;
        if (!token) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The refresh_token parameter is missing.")
            );
        }

        const scope = OAuthScope.parse(params.scope);
        if (scope.isFail()) {
            return Result.fail(scope.error);
        }

        const tokenHash = OpaqueToken.from(token).hash();
        const stored = await this.refreshTokens.get(tokenHash);
        if (stored.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(stored.error.message));
        }
        if (!stored.value) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The refresh token is invalid or has expired.")
            );
        }

        const record = stored.value;
        if (record.clientId !== client.id) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The refresh token was issued to another client.")
            );
        }

        if (record.status === "rotated") {
            const revoked = await this.revoker.revoke(record.grantId);
            if (revoked.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
            }
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "This refresh token was already used, so the login it belongs to has been revoked. Sign in again."
                )
            );
        }

        const grant = await this.grants.get(record.grantId);
        if (grant.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(grant.error.message));
        }
        if (!grant.value?.isUsable(Date.now())) {
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The login was revoked or has expired. Sign in again."
                )
            );
        }

        const resource = grant.value.servesResource(params.resource, issuer);
        if (resource.isFail()) {
            return Result.fail(resource.error);
        }

        /*
         * The new tokens first: a failure before the presented token is retired leaves it active,
         * so the client's retry refreshes again instead of reading as reuse.
         */
        const issued = await this.grantTokens.issue(grant.value, issuer);
        if (issued.isFail()) {
            return issued;
        }

        const rotated = await this.refreshTokens.markRotated(tokenHash, Date.now());
        if (rotated.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(rotated.error.message));
        }

        return issued;
    }
}

export const RefreshTokenGrantHandler = TokenGrantHandler.createImplementation({
    implementation: RefreshTokenGrantHandlerImpl,
    dependencies: [RefreshTokenRepository, GrantRepository, GrantRevoker, GrantTokens]
});
