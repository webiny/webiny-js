import React from "react";
import { CloudflarePostgres } from "@webiny/project-extensions-cloudflare/extensions/index.js";
import { PLANETSCALE_COMPONENT } from "~/params.js";
import type { PlanetScaleParams } from "~/params.js";
import { PlanetScaleConfig } from "~/infra/PlanetScaleConfig.js";
import { PlanetScaleStandaloneHooks } from "~/standalone/PlanetScaleStandaloneHooks.js";

/*
 * `<Infra.Core.PlanetScale />` in a Cloudflare project. The passwords never become env vars of the
 * project: both Workers would get them, and the migrator's is for the setup Worker only.
 */
export const PlanetScaleCloudflare = (params: PlanetScaleParams) => {
    const database = PlanetScaleConfig.fromParams(params);
    return (
        <>
            <CloudflarePostgres
                component={PLANETSCALE_COMPONENT}
                {...database.toCloudflareDatabase()}
            />
            <PlanetScaleStandaloneHooks />
        </>
    );
};
