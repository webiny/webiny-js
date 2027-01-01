import React from "react";
import { CloudflareTenantStorage } from "@webiny/project-extensions-cloudflare/extensions/index.js";
import type { TenantStoragePlanetScaleParams } from "~/params.js";
import { PlanetScaleTenantStorage } from "~/infra/PlanetScaleConfig.js";
import { PlanetScaleStandaloneHooks } from "~/standalone/PlanetScaleStandaloneHooks.js";

// `<Infra.Core.TenantStorage.PlanetScale>` in a Cloudflare project.
export const TenantStoragePlanetScaleCloudflare = (params: TenantStoragePlanetScaleParams) => {
    const storage = PlanetScaleTenantStorage.fromParams(params);
    return (
        <>
            <CloudflareTenantStorage
                id={params.id}
                label={params.label}
                // Only when set: a property rendered with an undefined value becomes an empty object
                // in the config, which the schema refuses.
                {...(params.retired !== undefined && { retired: params.retired })}
                {...(params.default !== undefined && { default: params.default })}
                component={storage.componentName}
                {...storage.database.toCloudflareDatabase()}
            />
            <PlanetScaleStandaloneHooks />
        </>
    );
};
