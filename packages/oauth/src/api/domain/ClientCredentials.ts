import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/**
 * Who a token, device or revocation request says it comes from (RFC 6749 §2.3): a public client
 * names itself with `client_id`; a confidential one adds its secret, in the `Authorization: Basic`
 * header (`client_secret_basic`) or the form (`client_secret_post`), never both.
 */
export class ClientCredentials {
    private static readonly BASIC_PREFIX = /^basic\s+/i;

    private constructor(
        public readonly clientId: string,
        // `null`: no secret was sent.
        public readonly secret: string | null
    ) {}

    /** A client that names itself and has nothing to prove, as on `/oauth/authorize`. */
    static named(clientId: string | undefined): Result<ClientCredentials, OAuthProtocolError> {
        if (!clientId) {
            return Result.fail(
                OAuthProtocolError.invalidClient("The client_id parameter is missing.")
            );
        }
        return Result.ok(new ClientCredentials(clientId, null));
    }

    /** From a request's form parameters and its `Authorization` header, if it has one. */
    static fromRequest(
        params: Record<string, string>,
        authorization: string | undefined
    ): Result<ClientCredentials, OAuthProtocolError> {
        const basic = ClientCredentials.parseBasic(authorization);
        if (basic.isFail()) {
            return Result.fail(basic.error);
        }

        if (!basic.value) {
            const named = ClientCredentials.named(params.client_id);
            if (named.isFail()) {
                return named;
            }
            return Result.ok(
                new ClientCredentials(named.value.clientId, params.client_secret || null)
            );
        }

        if (params.client_secret) {
            return Result.fail(
                OAuthProtocolError.invalidRequest(
                    "Send the client secret in the Authorization header or in the form, not both."
                )
            );
        }
        if (params.client_id && params.client_id !== basic.value.clientId) {
            return Result.fail(
                OAuthProtocolError.invalidClient(
                    "The client_id in the form isn't the one in the Authorization header."
                )
            );
        }
        return Result.ok(basic.value);
    }

    /*
     * `Basic base64(urlencode(client_id) ":" urlencode(client_secret))` (RFC 6749 §2.3.1). Any other
     * scheme isn't client authentication, so it is ignored.
     */
    private static parseBasic(
        authorization: string | undefined
    ): Result<ClientCredentials | null, OAuthProtocolError> {
        if (!authorization || !ClientCredentials.BASIC_PREFIX.test(authorization)) {
            return Result.ok(null);
        }

        const encoded = authorization.replace(ClientCredentials.BASIC_PREFIX, "").trim();
        const decoded = Buffer.from(encoded, "base64").toString("utf8");
        const separator = decoded.indexOf(":");
        if (separator < 1) {
            return Result.fail(
                OAuthProtocolError.invalidClient("The Authorization header isn't valid Basic auth.")
            );
        }

        try {
            const clientId = decodeURIComponent(decoded.slice(0, separator));
            const secret = decodeURIComponent(decoded.slice(separator + 1));
            return Result.ok(new ClientCredentials(clientId, secret || null));
        } catch {
            return Result.fail(
                OAuthProtocolError.invalidClient("The Authorization header isn't valid Basic auth.")
            );
        }
    }
}
