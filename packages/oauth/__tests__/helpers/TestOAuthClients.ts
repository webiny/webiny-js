import { Result } from "@webiny/feature/api";
import { ClientMetadata } from "~/api/domain/ClientMetadata.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";

export const TEST_CLIENT_ID = "test-cli";
export const TEST_CLIENT_NAME = "Test CLI";

/*
 * A public native app, as an MCP client running on the user's machine registers itself: a loopback
 * redirect on any port, every grant. Known without a registration, so each test can start at the
 * login; already approved, since there is no stored registration to keep.
 */
const metadata = ClientMetadata.parse(
    {
        client_name: TEST_CLIENT_NAME,
        redirect_uris: ["http://127.0.0.1/callback"],
        grant_types: ["authorization_code", "urn:ietf:params:oauth:grant-type:device_code"],
        token_endpoint_auth_method: "none"
    },
    { tokenEndpointAuthMethod: "none" }
);

const TEST_CLIENT = OAuthClient.register({
    id: TEST_CLIENT_ID,
    metadata: metadata.value,
    now: 0,
    lifetime: 1
}).client.approved();

class TestOAuthClientsImpl implements OAuthClients.Interface {
    constructor(private decoratee: OAuthClients.Interface) {}

    async get(clientId: string) {
        if (clientId === TEST_CLIENT_ID) {
            return Result.ok(TEST_CLIENT);
        }
        return this.decoratee.get(clientId);
    }
}

export const TestOAuthClients = OAuthClients.createDecorator({
    decorator: TestOAuthClientsImpl,
    dependencies: []
});
