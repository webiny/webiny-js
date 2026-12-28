import React from "react";
import { createPathResolver } from "@webiny/project";
import {
    ApiBeforeDeploy,
    ApiPulumi,
    CoreBeforeDeploy
} from "@webiny/project-extensions-aws/extensions/index.js";

/* The deploy-time code: each file is loaded by path, by the deploy step it hooks into. */
const infra = createPathResolver(import.meta.dirname, "infra");

/**
 * The package's deploy steps. `<Infra.Core.PlanetScale />` and each
 * `<Infra.Core.TenantStorage.PlanetScale>` render them; each step reads all of the config's
 * PlanetScale databases itself, and the project SDK registers a step that several components name
 * once.
 *
 * - `infra/ValidatePlanetScaleBeforeCoreDeploy`: refuses settings PlanetScale can't run with;
 * - `infra/ValidatePlanetScaleBeforeApiDeploy`: the same checks, for `deploy api` on its own;
 * - `infra/PlanetScaleApiPulumi`: the secrets, the API functions' connections, every storage's
 *   entry, and the schema setup's own role and connection.
 *
 * No build or watch step: there is no CA to put into the api bundles.
 */
export const PlanetScaleHooks = () => {
    return (
        <>
            <CoreBeforeDeploy src={infra("ValidatePlanetScaleBeforeCoreDeploy.js")} />
            <ApiBeforeDeploy src={infra("ValidatePlanetScaleBeforeApiDeploy.js")} />
            <ApiPulumi src={infra("PlanetScaleApiPulumi.js")} />
        </>
    );
};
