import { Result } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { AdminUrlUnknownError } from "~/api/domain/errors.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { CodeChallenge } from "~/api/domain/CodeChallenge.js";
import { OAuthScope } from "~/api/domain/OAuthScope.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import { CreateAuthorizationRequestUseCase } from "~/api/features/authorizationRequests/createAuthorizationRequest/index.js";
import { ClientAuthenticator } from "~/api/features/clients/abstractions.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { OAuthResources } from "~/api/features/resources/abstractions.js";
import { StartAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

// Admin's consent screen.
const ADMIN_CONSENT_PATH = "/oauth/authorize";

class StartAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: ClientAuthenticator.Interface,
        private createRequest: CreateAuthorizationRequestUseCase.Interface,
        private publicUrls: PublicUrls.Interface,
        private config: OAuthConfig.Interface,
        private resources: OAuthResources.Interface
    ) {}

    async execute(query: Record<string, string>, issuer: string) {
        // Until the client and the redirect URI check out, errors are never redirected.
        const client = await this.clients.identify(query.client_id, AUTHORIZATION_CODE_GRANT);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        const redirectUri = query.redirect_uri;
        if (!redirectUri) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The redirect_uri parameter is missing.")
            );
        }
        if (!client.value.allowsRedirect(redirectUri)) {
            return Result.fail(
                OAuthProtocolError.invalidRequest(
                    `The redirect_uri "${redirectUri}" isn't one the client "${client.value.name}" registered.`
                )
            );
        }
        // The policy may have narrowed since the client registered, or the client never did (CIMD).
        const policy = this.config.clients;
        if (!policy.allowsRedirect(RedirectUri.from(redirectUri))) {
            return Result.fail(
                OAuthProtocolError.invalidRequest(
                    `The redirect_uri "${redirectUri}" isn't allowed: this deployment only accepts redirects to ${policy.describeAllowedRedirectHosts()}.`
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

        const resource = this.resources.audienceFor(query.resource, issuer);
        if (resource.isFail()) {
            return redirectError(resource.error);
        }

        const adminUrl = await this.publicUrls.getAdminUrl();
        if (!adminUrl.isKnown()) {
            return redirectError(
                OAuthProtocolError.serverError(new AdminUrlUnknownError().message)
            );
        }

        const request = AuthorizationRequest.create({
            clientId: client.value.id,
            redirectUri,
            state,
            codeChallenge: codeChallenge.value.toString(),
            scope: scope.value.toString(),
            resource: resource.value,
            issuer,
            now: Date.now(),
            lifetime: this.config.lifetimes.authorizationRequest
        });
        const saved = await this.createRequest.execute(request);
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
    dependencies: [
        ClientAuthenticator,
        CreateAuthorizationRequestUseCase,
        PublicUrls,
        OAuthConfig,
        OAuthResources
    ]
});
