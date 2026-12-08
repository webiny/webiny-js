import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import type { Grant } from "~/api/domain/Grant.js";
import { RefreshToken } from "~/api/domain/RefreshToken.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { UpdateGrantUseCase } from "~/api/features/grants/updateGrant/index.js";
import { CreateRefreshTokenUseCase } from "~/api/features/refreshTokens/createRefreshToken/index.js";
import { GrantTokens as Abstraction } from "./abstractions.js";

class GrantTokensImpl implements Abstraction.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private createRefreshToken: CreateRefreshTokenUseCase.Interface,
        private updateGrant: UpdateGrantUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async issue(grant: Grant, issuer: string) {
        const now = Date.now();

        const accessToken = await this.accessTokens.issue({ grant, issuer, now });
        if (accessToken.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(accessToken.error.message));
        }

        const refreshToken = OpaqueToken.generate();
        const record = RefreshToken.create({
            tokenHash: refreshToken.hash(),
            grantId: grant.id,
            clientId: grant.clientId,
            now,
            // A refresh token can't outlive its grant: the grant's expiry is absolute.
            expiresAt: grant.expiresAt
        });
        const saved = await this.createRefreshToken.execute(record);
        if (saved.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(saved.error.message));
        }

        /*
         * When the grant was last used, for the user's list of connected apps. Only bookkeeping: the
         * tokens already exist, and failing now would leave the client without them.
         */
        const touched = await this.updateGrant.execute(grant.id, { lastUsedAt: now });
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
            tenants: grant.tenants.toArray()
        };
        return Result.ok(response);
    }
}

export const GrantTokens = Abstraction.createImplementation({
    implementation: GrantTokensImpl,
    dependencies: [AccessTokens, CreateRefreshTokenUseCase, UpdateGrantUseCase, Logger]
});
