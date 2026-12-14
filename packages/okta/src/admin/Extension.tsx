import React from "react";
import { useFeature } from "@webiny/app";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { RegisterFeature } from "@webiny/app-admin/components/RegisterFeature.js";
import { Okta } from "./Okta.js";
import { OktaFeature } from "./features/Okta/feature.js";

export const Extension = () => {
    const config = useFeature(RuntimeConfigFeature);

    return (
        <>
            <RegisterFeature feature={OktaFeature} />
            <Okta
                okta={{
                    issuer: String(config.get("REACT_APP_OKTA_ISSUER")),
                    clientId: String(config.get("REACT_APP_OKTA_CLIENT_ID"))
                }}
            />
        </>
    );
};
