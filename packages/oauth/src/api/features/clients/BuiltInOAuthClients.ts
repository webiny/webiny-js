import { AUTHORIZATION_CODE_GRANT } from "~/api/domain/constants.js";
import { DEVICE_CODE_GRANT } from "~/api/domain/constants.js";
import { REFRESH_TOKEN_GRANT } from "~/api/domain/constants.js";
import { WEBINYCTL_CLIENT_ID } from "~/api/domain/constants.js";
import { WEBINYCTL_CLIENT_NAME } from "~/api/domain/constants.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthClients } from "./abstractions.js";

const WEBINYCTL: OAuthClient = {
    id: WEBINYCTL_CLIENT_ID,
    name: WEBINYCTL_CLIENT_NAME,
    type: "public",
    grantTypes: [AUTHORIZATION_CODE_GRANT, REFRESH_TOKEN_GRANT, DEVICE_CODE_GRANT],
    redirectUris: "loopback"
};

class BuiltInOAuthClientsImpl implements OAuthClients.Interface {
    get(clientId: string): OAuthClient | null {
        if (clientId === WEBINYCTL.id) {
            return WEBINYCTL;
        }
        return null;
    }
}

export const BuiltInOAuthClients = OAuthClients.createImplementation({
    implementation: BuiltInOAuthClientsImpl,
    dependencies: []
});
