import { config as appConfig } from "@webiny/app/config.js";
import type { RuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import type { PasswordPolicy } from "./abstractions.js";

/**
 * The identity provider's password rules, from `config.json`: `<SelfHostedAuth>` sets
 * `WEBINY_ADMIN_PASSWORD_POLICY` directly, and the AWS hosting type fills it from the Cognito
 * user pool. A runtime `ADMIN_PASSWORD_POLICY` app config key overrides it.
 *
 * Read at the composition root because the install wizard renders before any identity provider
 * extension is mounted, so nothing could register the rules for it in time.
 */
export const readPasswordPolicyRules = (config: RuntimeConfig.Interface): PasswordPolicy.Rules => {
    let envRules: PasswordPolicy.Rules = {};
    try {
        envRules = JSON.parse(config.get("WEBINY_ADMIN_PASSWORD_POLICY") || "{}");
    } catch {
        // A malformed value means no rules; the API enforces its own either way.
    }

    return appConfig.getKey<PasswordPolicy.Rules>("ADMIN_PASSWORD_POLICY", envRules);
};
