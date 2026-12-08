/*
 * OAuthIssuer: the authorization server's public URL. Decorate it when the API sits behind a proxy or
 * tunnel whose public address the request headers don't carry.
 */
export { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
