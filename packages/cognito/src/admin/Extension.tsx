import React from "react";
import { useFeature } from "@webiny/app";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { RegisterFeature } from "@webiny/app-admin";
import { CognitoFeature } from "./presentation/Cognito/feature.js";
import { CognitoAdmin } from "./Cognito.js";

export const Extension = () => {
    const config = useFeature(RuntimeConfigFeature);
    const region = config.get("REACT_APP_USER_POOL_REGION") || "";
    const userPoolId = config.get("REACT_APP_USER_POOL_ID") || "";
    const clientId = config.get("REACT_APP_USER_POOL_WEB_CLIENT_ID") || "";
    const domain = config.get("REACT_APP_USER_POOL_DOMAIN");

    return (
        <>
            <RegisterFeature feature={CognitoFeature} />
            <CognitoAdmin
                login={{
                    region,
                    userPoolId,
                    clientId,
                    domain
                }}
            />
        </>
    );
};
