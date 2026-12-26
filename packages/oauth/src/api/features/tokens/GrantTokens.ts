import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import type { Grant } from "~/api/domain/Grant.js";
import { RefreshToken } from "~/api/domain/RefreshToken.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { CreateRefreshTokenUseCase } from "~/api/features/refreshTokens/createRefreshToken/index.js";
import { GrantTokens as Abstraction } from "./abstractions.js";

class GrantTokensImpl implements Abstraction.Interface {
    constructor(
        private accessTokens: AccessTokens.Interface,
        private createRefreshToken: CreateRefreshTokenUseCase.Interface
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
         * Nothing is written to the grant here. Its record is rewritten whole on every update, so a
         * write from a token request could put back a grant that a revocation running at the same
         * moment had just ended. When the grant was last used is when its newest refresh token was
         * issued (`ListGrantsLastUseUseCase`).
         */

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
    dependencies: [AccessTokens, CreateRefreshTokenUseCase]
});
