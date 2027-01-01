import React from "react";
import { createPathResolver } from "@webiny/project";
import { ApiBeforeBuild, ApiBeforeWatch } from "@webiny/project/extensions/index.js";

const standalone = createPathResolver(import.meta.dirname);

/**
 * The package's steps in a standalone or a Cloudflare project. `<Infra.Core.PlanetScale />` and every
 * `<Infra.Core.TenantStorage.PlanetScale>` render them; each reads all of the config's PlanetScale
 * databases itself, and the project SDK registers a step that several components name once.
 *
 * - `ValidatePlanetScaleBeforeApiWatch` and `ValidatePlanetScaleBeforeApiBuild`: before the server is
 *   watched or built, the same refusal as the AWS deploy's, for two storages in one schema of a
 *   branch or one role pair in two schemas (`PlanetScaleDatabases.assertApart`).
 */
export const PlanetScaleStandaloneHooks = () => {
    return (
        <>
            <ApiBeforeWatch src={standalone("ValidatePlanetScaleBeforeApiWatch.js")} />
            <ApiBeforeBuild src={standalone("ValidatePlanetScaleBeforeApiBuild.js")} />
        </>
    );
};
