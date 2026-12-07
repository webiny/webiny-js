/** A client Webiny issues tokens to. */
export interface OAuthClient {
    id: string;
    // Shown on the consent screen: "<name> will be able to do everything you can do in <tenant>".
    name: string;
    // Public: no secret, so every authorization code it redeems needs PKCE.
    type: "public";
    grantTypes: string[];
    // `loopback`: any `http://127.0.0.1:<port>/...` or `http://[::1]:<port>/...` (RFC 8252 §7.3).
    redirectUris: "loopback";
}
