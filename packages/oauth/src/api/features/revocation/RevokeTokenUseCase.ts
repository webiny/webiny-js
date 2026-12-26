import { Result } from "@webiny/feature/api";
import { REFRESH_TOKEN_GRANT } from "~/api/domain/constants.js";
import { InvalidAccessTokenError } from "~/api/domain/errors.js";
import { ClientCredentials } from "~/api/domain/ClientCredentials.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { AccessToken } from "~/api/domain/AccessToken.js";
import { AccessTokens } from "~/api/features/accessTokens/abstractions.js";
import { ClientAuthenticator } from "~/api/features/clients/abstractions.js";
import { GetRefreshTokenUseCase } from "~/api/features/refreshTokens/getRefreshToken/index.js";
import { GrantRevoker, RevokeTokenUseCase as UseCaseAbstraction } from "./abstractions.js";

interface TokenOwner {
    grantId: string;
    clientId: string;
}

class RevokeTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: ClientAuthenticator.Interface,
        private getRefreshToken: GetRefreshTokenUseCase.Interface,
        private accessTokens: AccessTokens.Interface,
        private revoker: GrantRevoker.Interface
    ) {}

    async execute(request: ClientAuthenticator.Request) {
        const { params } = request;
        const credentials = ClientCredentials.fromRequest(params, request.authorization);
        if (credentials.isFail()) {
            return Result.fail(credentials.error);
        }

        // Every client that can hold a refresh token may revoke it.
        const client = await this.clients.authenticate(credentials.value, REFRESH_TOKEN_GRANT);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        const token = params.token;
        if (!token) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The token parameter is missing.")
            );
        }

        const owner = await this.findOwner(token);
        if (owner.isFail()) {
            return Result.fail(owner.error);
        }
        if (!owner.value) {
            return Result.ok();
        }

        // RFC 7009 §2.1: a client may only revoke its own tokens.
        if (owner.value.clientId !== client.value.id) {
            return Result.fail(
                OAuthProtocolError.unauthorizedClient("The token was issued to another client.")
            );
        }

        const revoked = await this.revoker.revoke(owner.value.grantId, "client");
        if (revoked.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
        }
        return Result.ok();
    }

    /*
     * `token_type_hint` is only a hint (RFC 7009 §2.1), and the two kinds can't be mistaken for each
     * other: access tokens are JWTs, refresh tokens are opaque.
     */
    private async findOwner(token: string): Promise<Result<TokenOwner | null, OAuthProtocolError>> {
        if (AccessToken.hasJwtShape(token)) {
            const claims = await this.accessTokens.verify(token, { ignoreExpiration: true });
            if (claims.isFail()) {
                // Not one of ours, or forged: nothing to revoke.
                if (claims.error instanceof InvalidAccessTokenError) {
                    return Result.ok(null);
                }
                // The keys couldn't be read: the token may well be ours, so it can't be ignored.
                return Result.fail(OAuthProtocolError.serverError(claims.error.message));
            }
            return Result.ok({ grantId: claims.value.grant_id, clientId: claims.value.client_id });
        }

        const stored = await this.getRefreshToken.execute(OpaqueToken.from(token).hash());
        if (stored.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(stored.error.message));
        }
        if (!stored.value) {
            return Result.ok(null);
        }
        return Result.ok({ grantId: stored.value.grantId, clientId: stored.value.clientId });
    }
}

export const RevokeTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: RevokeTokenUseCaseImpl,
    dependencies: [ClientAuthenticator, GetRefreshTokenUseCase, AccessTokens, GrantRevoker]
});
