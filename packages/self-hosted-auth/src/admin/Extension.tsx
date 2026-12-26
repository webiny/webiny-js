import React from "react";
import { AdminUsers } from "@webiny/app-admin";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { EnvConfigFeature } from "@webiny/app/features/envConfig/feature.js";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { SelfHostedAuthGatewayFeature } from "./gateways/SelfHostedAuthGateway.js";
import { SelfHostedAuthUseCasesFeature } from "./features/feature.js";
import { SelfHostedAuthFeature } from "./presentation/feature.js";
import { SelfHostedLogin } from "./SelfHostedLogin.js";

/*
 * `SelfHostedAuthGateway` sends its own requests (the login screen renders before anyone is
 * authenticated), but takes its endpoint from `EnvConfig` like the rest of the app. The root
 * container resolves it from `config.json` at startup, so a relative API URL resolves the same way
 * here as everywhere else.
 *
 * The reset flag comes from `config.json`, and for a related reason: there is no authenticated
 * call this screen could make to ask whether the mutations exist. Absent means on, matching the
 * build param the API reads.
 *
 * `AdminUsers` is the same Users and Account screens Cognito projects get.
 */

export const Extension = () => {
    const envConfig = useFeature(EnvConfigFeature);
    const runtimeConfig = useFeature(RuntimeConfigFeature);
    const graphqlUrl = envConfig.get("graphqlApiUrl");
    const passwordReset = runtimeConfig.get("REACT_APP_SELF_HOSTED_EMAIL_PASSWORD_RESET");
    const passwordResetEnabled = passwordReset !== "false";

    return (
        <>
            <RegisterFeature feature={SelfHostedAuthGatewayFeature} options={{ graphqlUrl }} />
            <RegisterFeature feature={SelfHostedAuthUseCasesFeature} />
            <RegisterFeature feature={SelfHostedAuthFeature} />
            <SelfHostedLogin passwordResetEnabled={passwordResetEnabled} />
            <AdminUsers />
        </>
    );
};
