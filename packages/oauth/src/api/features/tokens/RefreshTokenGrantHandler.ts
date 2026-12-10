import { Result } from "@webiny/feature/api";
import { REFRESH_TOKEN_GRANT } from "~/api/domain/constants.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { RecordId } from "~/api/domain/RecordId.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { GetRefreshTokenUseCase } from "~/api/features/refreshTokens/getRefreshToken/index.js";
import { ClaimRefreshTokenRotationUseCase } from "~/api/features/refreshTokens/claimRefreshTokenRotation/index.js";
import { ReleaseRefreshTokenRotationUseCase } from "~/api/features/refreshTokens/releaseRefreshTokenRotation/index.js";
import { DeleteRefreshTokenUseCase } from "~/api/features/refreshTokens/deleteRefreshToken/index.js";
import { GrantRevalidationError } from "~/api/domain/errors.js";
import { OAuthGrantRevalidator } from "~/api/features/revalidation/abstractions.js";
import { GrantRevoker } from "~/api/features/revocation/abstractions.js";
import { GrantTokens, TokenGrantHandler } from "./abstractions.js";

const JUST_EXCHANGED =
    "This refresh token was just exchanged. Use the tokens that exchange returned.";

/**
 * `grant_type=refresh_token` (RFC 6749 §6), with rotation: every refresh hands out a new refresh
 * token and retires the one presented (OAuth 2.1 §4.3.1). A retired token presented again, after a
 * short grace for concurrent refreshes, means two parties hold the grant's tokens, so the whole
 * grant is revoked.
 */
class RefreshTokenGrantHandlerImpl implements TokenGrantHandler.Interface {
    readonly grantType = REFRESH_TOKEN_GRANT;

    constructor(
        private getRefreshToken: GetRefreshTokenUseCase.Interface,
        private claimRotation: ClaimRefreshTokenRotationUseCase.Interface,
        private releaseRotation: ReleaseRefreshTokenRotationUseCase.Interface,
        private deleteRefreshToken: DeleteRefreshTokenUseCase.Interface,
        private getGrant: GetGrantUseCase.Interface,
        private revoker: GrantRevoker.Interface,
        private revalidator: OAuthGrantRevalidator.Interface,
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
        const stored = await this.getRefreshToken.execute(tokenHash);
        if (stored.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(stored.error.message));
        }
        if (!stored.value) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The refresh token is invalid or has expired.")
            );
        }

        const record = stored.value;
        if (!record.isIssuedTo(client.id)) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The refresh token was issued to another client.")
            );
        }

        if (record.isRotated()) {
            /*
             * Rotated moments ago, it is a client refreshing from several requests at once or
             * retrying one that timed out: refused, but the grant is kept.
             */
            if (record.wasRotatedWithinGrace(Date.now())) {
                return Result.fail(OAuthProtocolError.invalidGrant(JUST_EXCHANGED));
            }
            const revoked = await this.revoker.revoke(record.grantId, "refreshTokenReuse");
            if (revoked.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
            }
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "This refresh token was already used, so the login it belongs to has been revoked. Sign in again."
                )
            );
        }

        const grant = await this.getGrant.execute(record.grantId);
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

        // Whether the grant's user may still have tokens: refused, the grant ends.
        const revalidated = await this.revalidator.revalidate(grant.value);
        if (revalidated.isFail()) {
            if (!(revalidated.error instanceof GrantRevalidationError)) {
                return Result.fail(OAuthProtocolError.serverError(revalidated.error.message));
            }
            const revoked = await this.revoker.revoke(grant.value.id, "revalidation");
            if (revoked.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
            }
            return Result.fail(OAuthProtocolError.invalidGrant(revalidated.error.message));
        }

        /*
         * The presented token is retired before new tokens are issued, and only the exchange that
         * retired it issues them: of two refreshes that overlap, the other is refused as just
         * exchanged, so one refresh token never forks into two chains.
         */
        const rotation: RefreshTokenRotation = {
            id: RecordId.generate().toString(),
            at: Date.now()
        };
        const claimed = await this.claimRotation.execute(tokenHash, rotation);
        if (claimed.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(claimed.error.message));
        }
        if (!claimed.value) {
            return Result.fail(OAuthProtocolError.invalidGrant(JUST_EXCHANGED));
        }

        const issued = await this.grantTokens.issue(grant.value, issuer);
        if (issued.isFail()) {
            // The token goes back to active, so the client's retry refreshes instead of reading as reuse.
            await this.releaseRotation.execute(tokenHash, rotation);
            return issued;
        }

        /*
         * Checked again once the new tokens exist: an exchange whose claim was written after this
         * one read its own back holds the token now. The refresh token issued here is withdrawn
         * before it leaves, and only the last claim's exchange answers with tokens.
         */
        const held = await this.getRefreshToken.execute(tokenHash);
        if (held.isOk() && held.value?.isRotatedBy(rotation)) {
            return issued;
        }
        const newTokenHash = OpaqueToken.from(issued.value.refresh_token).hash();
        await this.deleteRefreshToken.execute(newTokenHash);
        if (held.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(held.error.message));
        }
        return Result.fail(OAuthProtocolError.invalidGrant(JUST_EXCHANGED));
    }
}

export const RefreshTokenGrantHandler = TokenGrantHandler.createImplementation({
    implementation: RefreshTokenGrantHandlerImpl,
    dependencies: [
        GetRefreshTokenUseCase,
        ClaimRefreshTokenRotationUseCase,
        ReleaseRefreshTokenRotationUseCase,
        DeleteRefreshTokenUseCase,
        GetGrantUseCase,
        GrantRevoker,
        OAuthGrantRevalidator,
        GrantTokens
    ]
});
