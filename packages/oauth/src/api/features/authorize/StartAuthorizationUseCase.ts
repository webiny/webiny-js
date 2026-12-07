import { Result } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { AdminUrlUnknownError } from "~/api/domain/errors.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { RecordId } from "~/api/domain/RecordId.js";
import { CodeChallenge } from "~/api/domain/CodeChallenge.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import type { AuthorizationRequest } from "~/api/domain/types.js";
import { AuthorizationRequestRepository } from "~/api/features/authorizationRequests/abstractions.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { authenticateClient } from "~/api/features/clients/authenticateClient.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { StartAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

// Admin's consent screen.
const ADMIN_CONSENT_PATH = "/oauth/authorize";

class StartAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: OAuthClients.Interface,
        private requests: AuthorizationRequestRepository.Interface,
        private publicUrls: PublicUrls.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async execute(query: Record<string, string>, issuer: string) {
        // Until the client and the redirect URI check out, errors are never redirected.
        const client = authenticateClient(this.clients, query.client_id, AUTHORIZATION_CODE_GRANT);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        const redirectUri = query.redirect_uri;
        if (!redirectUri) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The redirect_uri parameter is missing.")
            );
        }
        if (!RedirectUri.from(redirectUri).isAllowedFor(client.value)) {
            return Result.fail(
                OAuthProtocolError.invalidRequest(
                    `The redirect_uri "${redirectUri}" isn't allowed for "${client.value.id}": it must be a loopback address, http://127.0.0.1:<port>/... or http://[::1]:<port>/...`
                )
            );
        }

        // From here on the client gets the error at its redirect URI.
        const state = query.state;
        const redirectError = (error: OAuthProtocolError) => {
            const params: Record<string, string> = {
                error: error.error,
                error_description: error.message,
                iss: issuer
            };
            if (state) {
                params.state = state;
            }
            return Result.ok({ location: RedirectUri.from(redirectUri).withParams(params) });
        };

        if (query.response_type !== "code") {
            return redirectError(
                OAuthProtocolError.unsupportedResponseType('The response_type must be "code".')
            );
        }
        if (!state) {
            return redirectError(
                OAuthProtocolError.invalidRequest("The state parameter is required.")
            );
        }

        if (!query.code_challenge) {
            return redirectError(
                OAuthProtocolError.invalidRequest(
                    "PKCE is required: send a code_challenge with code_challenge_method=S256."
                )
            );
        }
        if (query.code_challenge_method !== "S256") {
            return redirectError(
                OAuthProtocolError.invalidRequest('The code_challenge_method must be "S256".')
            );
        }
        const codeChallenge = CodeChallenge.parse(query.code_challenge);
        if (codeChallenge.isFail()) {
            return redirectError(codeChallenge.error);
        }

        const scope = OAuthScope.parse(query.scope);
        if (scope.isFail()) {
            return redirectError(scope.error);
        }

        const adminUrl = await this.publicUrls.getAdminUrl();
        if (!adminUrl.isKnown()) {
            return redirectError(
                OAuthProtocolError.serverError(new AdminUrlUnknownError().message)
            );
        }

        const now = Date.now();
        const request: AuthorizationRequest = {
            id: RecordId.generate().toString(),
            clientId: client.value.id,
            redirectUri,
            state,
            codeChallenge: codeChallenge.value.toString(),
            codeChallengeMethod: "S256",
            scope: scope.value.toString(),
            issuer,
            createdAt: now,
            expiresAt: now + this.config.lifetimes.authorizationRequest * 1000
        };
        const saved = await this.requests.create(request);
        if (saved.isFail()) {
            return redirectError(OAuthProtocolError.serverError(saved.error.message));
        }

        const location = RedirectUri.from(adminUrl.join(ADMIN_CONSENT_PATH)).withParams({
            request: request.id
        });
        return Result.ok({ location });
    }
}

export const StartAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: StartAuthorizationUseCaseImpl,
    dependencies: [OAuthClients, AuthorizationRequestRepository, PublicUrls, OAuthConfig]
});
