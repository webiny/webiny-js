import { Result } from "@webiny/feature/api";
import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { ClientMetadata } from "~/api/domain/ClientMetadata.js";
import { JsonBody } from "~/api/domain/JsonBody.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { RecordId } from "~/api/domain/RecordId.js";
import { CreateClientUseCase } from "~/api/features/clients/createClient/index.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { RegisterClientUseCase as UseCaseAbstraction } from "./abstractions.js";

class RegisterClientUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private createClient: CreateClientUseCase.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async execute(body: unknown) {
        const policy = this.config.clients;
        if (!policy.dynamicRegistration) {
            return Result.fail(
                OAuthProtocolError.accessDenied(
                    "This deployment doesn't allow clients to register themselves."
                )
            );
        }

        const json = JsonBody.parse(body);
        if (json.isFail()) {
            return Result.fail(json.error);
        }

        // RFC 7591 §2: without a `token_endpoint_auth_method`, a client gets a secret.
        const metadata = ClientMetadata.parse(json.value.value, {
            tokenEndpointAuthMethod: "client_secret_basic"
        });
        if (metadata.isFail()) {
            return Result.fail(metadata.error);
        }

        const refused = metadata.value.redirectUris.find(uri => !policy.allowsRedirect(uri));
        if (refused) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(
                    `The redirect URI "${refused.toString()}" isn't allowed: this deployment only accepts redirects to ${policy.describeAllowedRedirectHosts()}.`
                )
            );
        }

        const now = Date.now();
        const { client, secret } = OAuthClient.register({
            id: RecordId.generate().toString(),
            metadata: metadata.value,
            now,
            lifetime: this.config.lifetimes.unapprovedClient
        });

        const saved = await this.createClient.execute(client);
        if (saved.isFail()) {
            return Result.fail(OAuthProtocolError.serverError(saved.error.message));
        }

        const responseTypes: string[] = [];
        if (client.allowsGrant(AUTHORIZATION_CODE_GRANT)) {
            responseTypes.push("code");
        }

        const response: UseCaseAbstraction.Response = {
            client_id: client.id,
            client_id_issued_at: Math.floor(now / 1000),
            client_name: client.name,
            redirect_uris: client.redirectUris,
            grant_types: client.grantTypes,
            response_types: responseTypes,
            token_endpoint_auth_method: client.tokenEndpointAuthMethod
        };
        if (secret) {
            response.client_secret = secret.toString();
            response.client_secret_expires_at = 0;
        }
        if (client.logoUri) {
            response.logo_uri = client.logoUri;
        }
        if (client.clientUri) {
            response.client_uri = client.clientUri;
        }
        return Result.ok(response);
    }
}

export const RegisterClientUseCase = UseCaseAbstraction.createImplementation({
    implementation: RegisterClientUseCaseImpl,
    dependencies: [CreateClientUseCase, OAuthConfig]
});
