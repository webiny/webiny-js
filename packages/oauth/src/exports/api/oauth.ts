/*
 * OAuthIssuer: the authorization server's public URL. For a tunnel (ngrok) or another domain, set
 * `<OAuth issuerDomain="abc.ngrok.app" />` in `webiny.config.tsx` instead: it replaces the domain and
 * keeps the path Webiny uses. Implement or decorate this only for what that can't express.
 */
export { OAuthIssuer } from "~/api/features/issuer/abstractions.js";

/*
 * OAuthGrantRevalidator: asked on every refresh whether a connection's user may still have tokens.
 * Decorate it when users come from an IdP's claims (Okta, Auth0) to also ask the IdP whether the
 * user is still active; a refusal revokes the connection.
 */
export { OAuthGrantRevalidator } from "~/api/features/revalidation/abstractions.js";
