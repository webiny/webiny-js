import { Result } from "@webiny/feature/api";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { CodeChallenge } from "~/api/domain/CodeChallenge.js";
import { AuthorizationCodeRepository } from "~/api/features/authorizationCodes/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { GrantRevoker } from "~/api/features/revocation/abstractions.js";
import { GrantTokens, TokenGrantHandler } from "./abstractions.js";

/** `grant_type=authorization_code` (RFC 6749 §4.1.3), with the PKCE verifier (RFC 7636 §4.5). */
class AuthorizationCodeGrantHandlerImpl implements TokenGrantHandler.Interface {
    readonly grantType = AUTHORIZATION_CODE_GRANT;

    constructor(
        private codes: AuthorizationCodeRepository.Interface,
        private grants: GrantRepository.Interface,
        private revoker: GrantRevoker.Interface,
        private grantTokens: GrantTokens.Interface
    ) {}

    async handle(client: OAuthClient, params: TokenGrantHandler.Params, issuer: string) {
        const { code, code_verifier: verifier, redirect_uri: redirectUri } = params;
        if (!code) {
            return Result.fail(OAuthProtocolError.invalidRequest("The code parameter is missing."));
        }
        if (!verifier) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The code_verifier parameter is missing.")
            );
        }
        if (!redirectUri) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The redirect_uri parameter is missing.")
            );
        }

        const codeHash = OpaqueToken.from(code).hash();
        const stored = await this.codes.get(codeHash);
        if (stored.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(stored.error.message));
        }
        if (!stored.value) {
            return Result.fail(
                OAuthProtocolError.invalidGrant("The authorization code is invalid or has expired.")
            );
        }

        const record = stored.value;

        /*
         * A code is redeemed once (RFC 6749 §4.1.2). Presented again, someone else may hold it, so
         * every token issued for it stops working: the grant is revoked.
         */
        if (record.usedAt !== null) {
            const revoked = await this.revoker.revoke(record.grantId);
            if (revoked.isFail()) {
                return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
            }
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The authorization code was already used, so the login it started has been revoked. Sign in again."
                )
            );
        }

        if (record.clientId !== client.id) {
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The authorization code was issued to another client."
                )
            );
        }
        if (record.redirectUri !== redirectUri) {
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The redirect_uri doesn't match the one the code was issued for."
                )
            );
        }
        if (!CodeChallenge.fromStored(record.codeChallenge).matches(verifier)) {
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The code_verifier doesn't match the code challenge."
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

        const used = await this.codes.markUsed(codeHash, Date.now());
        if (used.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(used.error.message));
        }

        return this.grantTokens.issue(grant.value, issuer);
    }
}

export const AuthorizationCodeGrantHandler = TokenGrantHandler.createImplementation({
    implementation: AuthorizationCodeGrantHandlerImpl,
    dependencies: [AuthorizationCodeRepository, GrantRepository, GrantRevoker, GrantTokens]
});
