import { Result } from "webiny/api";
import { OAuthIssuer } from "webiny/api/oauth";

/*
 * TEMPORARY, for testing the claude.ai connector through the ngrok tunnel: the dev proxy names the
 * API by its `.localhost` address, which claude.ai's servers can't reach. This makes the OAuth issuer
 * (and with it the AS metadata, the protected resource metadata, the 401 challenge and the token
 * `iss`/`aud`) the tunnel's URL. Remove with the rest of `extensions/mcpDemo`.
 */
const TUNNEL_API_URL = "https://coming-tidbit-appease.ngrok-free.dev/api";

class TunnelOAuthIssuerImpl implements OAuthIssuer.Interface {
    constructor(_decoratee: OAuthIssuer.Interface) {}

    async get(_request: OAuthIssuer.Request) {
        return Result.ok(TUNNEL_API_URL);
    }
}

export const TunnelOAuthIssuer = OAuthIssuer.createDecorator({
    decorator: TunnelOAuthIssuerImpl,
    dependencies: []
});
