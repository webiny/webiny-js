import { createAbstraction } from "@webiny/feature/api";
import type { OAuthConfig as OAuthConfigValue } from "~/api/domain/OAuthConfig.js";
import type { OAuthLifetimes } from "~/api/domain/OAuthConfig.js";
import type { OAuthClientPolicy } from "~/api/domain/OAuthClientPolicy.js";
import type { IssuerDomain as IssuerDomainValue } from "~/api/domain/IssuerDomain.js";

/**
 * How the authorization server is set up. `OAuthFeature` registers `BuildParamsOAuthConfig`,
 * which builds it with `OAuthConfig.create(...)`: the grant and access token lifetimes (seconds) and
 * the client policy (`{ allowedRedirectHosts, dynamicRegistration, metadataDocuments }`) and the
 * issuer's domain come from the project's
 * `<OAuth grantLifetime={...} accessTokenLifetime={...} clients={...} issuerDomain="..." />` in
 * `webiny.config.tsx`, which writes them to the `OAuth` build param; the signing key comes from
 * `WEBINY_OAUTH_SIGNING_KEY`, and everything else has a fixed default.
 */
export const OAuthConfig = createAbstraction<OAuthConfigValue>("OAuth/Config");

export namespace OAuthConfig {
    export type Interface = OAuthConfigValue;
    export type Lifetimes = OAuthLifetimes;
    export type ClientPolicy = OAuthClientPolicy;
    export type IssuerDomain = IssuerDomainValue;
}
