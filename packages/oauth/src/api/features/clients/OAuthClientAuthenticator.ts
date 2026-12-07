import { Result } from "@webiny/feature/api";
import type { ClientCredentials } from "~/api/domain/ClientCredentials.js";
import { OAuthUnknownClientError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { ClientAuthenticator } from "./abstractions.js";
import { OAuthClients } from "./abstractions.js";

type Outcome = Result<OAuthClient, OAuthProtocolError>;

class OAuthClientAuthenticatorImpl implements ClientAuthenticator.Interface {
    constructor(private clients: OAuthClients.Interface) {}

    async identify(clientId: string | undefined, grantType: string): Promise<Outcome> {
        if (!clientId) {
            return Result.fail(
                OAuthProtocolError.invalidClient("The client_id parameter is missing.")
            );
        }

        const found = await this.clients.get(clientId);
        if (found.isFail()) {
            if (found.error instanceof OAuthUnknownClientError) {
                return Result.fail(OAuthProtocolError.invalidClient(found.error.message));
            }
            return Result.fail(OAuthProtocolError.serverError(found.error.message));
        }

        const client = found.value;
        if (!client.allowsGrant(grantType)) {
            return Result.fail(
                OAuthProtocolError.unauthorizedClient(
                    `The client "${client.id}" may not use the "${grantType}" grant.`
                )
            );
        }
        return Result.ok(client);
    }

    async authenticate(credentials: ClientCredentials, grantType: string): Promise<Outcome> {
        const client = await this.identify(credentials.clientId, grantType);
        if (client.isFail()) {
            return client;
        }

        const authenticated = client.value.authenticate(credentials);
        if (authenticated.isFail()) {
            return Result.fail(authenticated.error);
        }
        return client;
    }
}

export const OAuthClientAuthenticator = ClientAuthenticator.createImplementation({
    implementation: OAuthClientAuthenticatorImpl,
    dependencies: [OAuthClients]
});
