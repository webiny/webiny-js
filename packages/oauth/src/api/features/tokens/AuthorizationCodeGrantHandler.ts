import { Result } from "@webiny/feature/api";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { CodeChallenge } from "~/api/domain/CodeChallenge.js";
import { RecordId } from "~/api/domain/RecordId.js";
import type { AuthorizationCodeRedemption } from "~/api/domain/types.js";
import { GetAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/getAuthorizationCode/index.js";
import { ClaimAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/claimAuthorizationCode/index.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { GrantRevoker } from "~/api/features/revocation/abstractions.js";
import { GrantTokens, TokenGrantHandler } from "./abstractions.js";

/** `grant_type=authorization_code` (RFC 6749 §4.1.3), with the PKCE verifier (RFC 7636 §4.5). */
class AuthorizationCodeGrantHandlerImpl implements TokenGrantHandler.Interface {
    readonly grantType = AUTHORIZATION_CODE_GRANT;

    constructor(
        private getCode: GetAuthorizationCodeUseCase.Interface,
        private claimCode: ClaimAuthorizationCodeUseCase.Interface,
        private getGrant: GetGrantUseCase.Interface,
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
        const stored = await this.getCode.execute(codeHash);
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
        if (record.wasRedeemed()) {
            return this.refuseReuse(record.grantId);
        }

        if (!record.isIssuedTo(client.id)) {
            return Result.fail(
                OAuthProtocolError.invalidGrant(
                    "The authorization code was issued to another client."
                )
            );
        }
        if (!record.matchesRedirectUri(redirectUri)) {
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

        /*
         * The code is redeemed before tokens are issued, and only the request that redeemed it
         * issues them. Two requests that overlap both presented the code, which is the code used
         * twice: the grant is revoked, as for a code presented again later.
         */
        const redemption: AuthorizationCodeRedemption = {
            id: RecordId.generate().toString(),
            at: Date.now()
        };
        const claimed = await this.claimCode.execute(codeHash, redemption);
        if (claimed.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(claimed.error.message));
        }
        if (!claimed.value) {
            return this.refuseReuse(record.grantId);
        }

        const issued = await this.grantTokens.issue(grant.value, issuer);
        if (issued.isFail()) {
            return issued;
        }

        /*
         * Checked again once the tokens exist: a request whose redemption was written after this
         * one read its own back holds the code now. Revoking the grant withdraws the tokens issued
         * here along with the other request's.
         */
        const held = await this.getCode.execute(codeHash);
        if (held.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(held.error.message));
        }
        if (!held.value?.isRedeemedBy(redemption)) {
            return this.refuseReuse(record.grantId);
        }
        return issued;
    }

    // A code presented more than once: every token issued for it stops working (RFC 6749 §4.1.2).
    private async refuseReuse(
        grantId: string
    ): Promise<Result<GrantTokens.Response, OAuthProtocolError>> {
        const revoked = await this.revoker.revoke(grantId, "authorizationCodeReuse");
        if (revoked.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(revoked.error.message));
        }
        return Result.fail(
            OAuthProtocolError.invalidGrant(
                "The authorization code was already used, so the login it started has been revoked. Sign in again."
            )
        );
    }
}

export const AuthorizationCodeGrantHandler = TokenGrantHandler.createImplementation({
    implementation: AuthorizationCodeGrantHandlerImpl,
    dependencies: [
        GetAuthorizationCodeUseCase,
        ClaimAuthorizationCodeUseCase,
        GetGrantUseCase,
        GrantRevoker,
        GrantTokens
    ]
});
