import { Result } from "@webiny/feature/api";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import type { OAuthClients } from "./abstractions.js";

/**
 * The client a token, device or revocation request comes from. Every client is public, so it
 * authenticates by naming itself (`client_id`, RFC 6749 §2.3) and proves itself with PKCE or a
 * device code instead of a secret. `grantType` is what the client must be allowed to use.
 */
export const authenticateClient = (
    clients: OAuthClients.Interface,
    clientId: string | undefined,
    grantType: string
): Result<OAuthClient, OAuthProtocolError> => {
    if (!clientId) {
        return Result.fail(OAuthProtocolError.invalidClient("The client_id parameter is missing."));
    }

    const client = clients.get(clientId);
    if (!client) {
        return Result.fail(OAuthProtocolError.invalidClient(`Unknown client "${clientId}".`));
    }

    if (!client.grantTypes.includes(grantType)) {
        return Result.fail(
            OAuthProtocolError.unauthorizedClient(
                `The client "${clientId}" may not use the "${grantType}" grant.`
            )
        );
    }

    return Result.ok(client);
};
