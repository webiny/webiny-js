import React from "react";
import { useFeature } from "@webiny/app";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { RegisterFeature } from "@webiny/app-admin/components/RegisterFeature.js";
import { Auth0 } from "./Auth0.js";
import { Auth0Feature } from "./features/Auth0/feature.js";

export const Extension = () => {
    const config = useFeature(RuntimeConfigFeature);

    return (
        <>
            <RegisterFeature feature={Auth0Feature} />
            <Auth0
                auth0={{
                    domain: String(config.get("REACT_APP_AUTH0_ISSUER")),
                    clientId: String(config.get("REACT_APP_AUTH0_CLIENT_ID"))
                }}
            />
        </>
    );
};
