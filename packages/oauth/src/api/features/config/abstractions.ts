import { createAbstraction } from "@webiny/feature/api";
import type { OAuthConfig as OAuthConfigValue } from "~/api/domain/OAuthConfig.js";
import type { OAuthLifetimes } from "~/api/domain/OAuthConfig.js";
import type { OAuthClientPolicy } from "~/api/domain/OAuthClientPolicy.js";

/**
 * How the authorization server is set up. `OAuthFeature` registers `BuildParamsOAuthConfig`,
 * which builds it with `OAuthConfig.create(...)`: the grant and access token lifetimes come from
 * `<Api.BuildParam paramName="OAuth" value={{ grantLifetime, accessTokenLifetime }} />` (seconds),
 * the client policy from the same param's `clients` (`{ allowedRedirectHosts, dynamicRegistration,
 * metadataDocuments }`), the signing key from `WEBINY_OAUTH_SIGNING_KEY`, and everything else has a
 * fixed default.
 */
export const OAuthConfig = createAbstraction<OAuthConfigValue>("OAuth/Config");

export namespace OAuthConfig {
    export type Interface = OAuthConfigValue;
    export type Lifetimes = OAuthLifetimes;
    export type ClientPolicy = OAuthClientPolicy;
}
