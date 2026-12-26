import { Result } from "@webiny/feature/api";
import { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { OAuthUnknownClientError } from "~/api/domain/errors.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { GetClientUseCase } from "./getClient/index.js";
import { ClientMetadataDocuments } from "./abstractions.js";
import { OAuthClients } from "./abstractions.js";

/**
 * A `client_id` that is an `https` URL names a metadata document, when the project's policy accepts
 * them; any other is a client that registered itself.
 */
class RegisteredOAuthClientsImpl implements OAuthClients.Interface {
    constructor(
        private getClient: GetClientUseCase.Interface,
        private documents: ClientMetadataDocuments.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async get(clientId: string) {
        if (ClientMetadataDocumentUrl.isCandidate(clientId)) {
            if (!this.config.clients.metadataDocuments) {
                return Result.fail(
                    new OAuthUnknownClientError(
                        clientId,
                        "This deployment doesn't accept clients identified by the URL of a metadata document. Register the client instead."
                    )
                );
            }

            const url = ClientMetadataDocumentUrl.parse(clientId);
            if (url.isFail()) {
                return Result.fail(url.error);
            }
            return this.documents.load(url.value);
        }

        return this.getClient.execute(clientId);
    }
}

export const RegisteredOAuthClients = OAuthClients.createImplementation({
    implementation: RegisteredOAuthClientsImpl,
    dependencies: [GetClientUseCase, ClientMetadataDocuments, OAuthConfig]
});
