import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { RefreshToken } from "~/api/domain/types.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { RefreshTokenRepository } from "~/api/features/refreshTokens/abstractions.js";
import { GrantTokens as Abstraction } from "./abstractions.js";

class GrantTokensImpl implements Abstraction.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private refreshTokens: RefreshTokenRepository.Interface,
        private grants: GrantRepository.Interface,
        private logger: Logger.Interface
    ) {}

    async issue(grant: Grant, issuer: string) {
        const now = Date.now();

        const accessToken = await this.accessTokens.issue({ grant, issuer, now });
        if (accessToken.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(accessToken.error.message));
        }

        const refreshToken = OpaqueToken.generate();
        const record: RefreshToken = {
            tokenHash: refreshToken.hash(),
            grantId: grant.id,
            tenant: grant.tenant,
            clientId: grant.clientId,
            status: "active",
            createdAt: now,
            // A refresh token can't outlive its grant: the grant's expiry is absolute.
            expiresAt: grant.expiresAt,
            rotatedAt: null
        };
        const saved = await this.refreshTokens.create(record);
        if (saved.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(saved.error.message));
        }

        /*
         * When the grant was last used, for the user's list of connected apps. Only bookkeeping: the
         * tokens already exist, and failing now would leave the client without them.
         */
        const touched = await this.grants.update(grant.id, { lastUsedAt: now });
        if (touched.isFail()) {
            this.logger.warn(
                { error: touched.error, grantId: grant.id },
                "Could not record when the OAuth grant was last used."
            );
        }

        const response: Abstraction.Response = {
            access_token: accessToken.value.token,
            token_type: "Bearer",
            expires_in: Math.max(0, accessToken.value.expiresAt - Math.floor(now / 1000)),
            refresh_token: refreshToken.toString(),
            scope: grant.scope,
            tenant: grant.tenant
        };
        return Result.ok(response);
    }
}

export const GrantTokens = Abstraction.createImplementation({
    implementation: GrantTokensImpl,
    dependencies: [AccessTokens, RefreshTokenRepository, GrantRepository, Logger]
});
