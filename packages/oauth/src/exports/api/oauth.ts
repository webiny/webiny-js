/*
 * OAuthIssuer: the authorization server's public URL. Decorate it when the API sits behind a proxy or
 * tunnel whose public address the request headers don't carry.
 */
export { OAuthIssuer } from "~/api/features/issuer/abstractions.js";

/*
 * OAuthGrantRevalidator: asked on every refresh whether a connection's user may still have tokens.
 * Decorate it when users come from an IdP's claims (Okta, Auth0) to also ask the IdP whether the
 * user is still active; a refusal revokes the connection.
 */
export { OAuthGrantRevalidator } from "~/api/features/revalidation/abstractions.js";
