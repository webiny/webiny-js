import React from "react";
import { createPathResolver } from "@webiny/project";
import { ApiBeforeBuild, ApiBeforeWatch } from "@webiny/project/extensions/index.js";

const standalone = createPathResolver(import.meta.dirname);

/**
 * The package's steps in a standalone project. `<Infra.Core.PlanetScale />` and every
 * `<Infra.TenantStorage.PlanetScale>` render them; each reads all of the config's PlanetScale
 * databases itself, and the project SDK registers a step that several components name once.
 *
 * - `ValidatePlanetScaleBeforeApiWatch` and `ValidatePlanetScaleBeforeApiBuild`: before the server is
 *   watched or built, the AWS deploy's refusals that apply to a server (`PlanetScaleDatabases.assertStandalone`):
 *   two default databases, two storages in one schema of a branch, one role pair in two schemas.
 */
export const PlanetScaleStandaloneHooks = () => {
    return (
        <>
            <ApiBeforeWatch src={standalone("ValidatePlanetScaleBeforeApiWatch.js")} />
            <ApiBeforeBuild src={standalone("ValidatePlanetScaleBeforeApiBuild.js")} />
        </>
    );
};
