import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { OAUTH_BUILD_PARAM } from "~/api/domain/constants.js";
import { SIGNING_KEY_ENV_VAR } from "~/api/domain/constants.js";
import { OAuthConfig as OAuthConfigValue } from "~/api/domain/OAuthConfig.js";
import type { OAuthConfigInput } from "~/api/domain/OAuthConfig.js";
import { OAuthConfig } from "./abstractions.js";

/**
 * The configuration, from the `OAuth` build param and the environment. The signing key comes from
 * the environment on purpose: it is a private key. Build params are baked into the API bundle (the
 * standalone image refuses baked secrets, see `assertNoBakedSecrets`), and the env var lets an
 * operator provide or rotate the key without a rebuild. Unset, the key is generated and stored on
 * first use.
 */
class BuildParamsOAuthConfigImpl implements OAuthConfig.Interface {
    public readonly lifetimes: OAuthConfig.Lifetimes;
    public readonly clients: OAuthConfig.ClientPolicy;
    public readonly issuerDomain: OAuthConfig.IssuerDomain | null;
    public readonly signingKey: string | null;

    constructor(buildParams: BuildParams.Interface) {
        const param = buildParams.get<Omit<OAuthConfigInput, "signingKey">>(OAUTH_BUILD_PARAM);
        const config = OAuthConfigValue.create({
            grantLifetime: param?.grantLifetime,
            accessTokenLifetime: param?.accessTokenLifetime,
            clients: param?.clients,
            issuerDomain: param?.issuerDomain,
            signingKey: process.env[SIGNING_KEY_ENV_VAR]
        });

        this.lifetimes = config.lifetimes;
        this.clients = config.clients;
        this.issuerDomain = config.issuerDomain;
        this.signingKey = config.signingKey;
    }
}

export const BuildParamsOAuthConfig = OAuthConfig.createImplementation({
    implementation: BuildParamsOAuthConfigImpl,
    dependencies: [BuildParams]
});
