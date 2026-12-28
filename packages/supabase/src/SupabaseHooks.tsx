import React from "react";
import { createPathResolver } from "@webiny/project";
import { ApiAfterBuild, ApiBeforeWatch } from "@webiny/project/extensions/index.js";
import { ApiPulumi, CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/index.js";

/* The deploy-time code: each file is loaded by path, by the deploy step it hooks into. */
const infra = createPathResolver(import.meta.dirname, "infra");

/**
 * The package's deploy steps. `<Infra.Core.Supabase />` and every
 * `<Infra.Core.TenantStorage.Supabase>` render them; each step reads all of the config's Supabase
 * databases itself, and the project SDK registers a step that several components name once.
 *
 * - `infra/ValidateSupabaseBeforeCoreDeploy`: refuses settings Supabase can't run with;
 * - `infra/SupabaseApiPulumi`: the secrets, the API functions' connections, every storage's entry,
 *   and the schema setup's own role and connection;
 * - `infra/CopySupabaseCaAfterApiBuild`: Supabase's root CA into the api bundles;
 * - `infra/UseLocalSupabaseCaInApiWatch`: `webiny watch api` verifies the pooler with this
 *   package's copy of the CA, which stands for the one in the deployed functions' code.
 */
export const SupabaseHooks = () => {
    return (
        <>
            <CoreBeforeDeploy src={infra("ValidateSupabaseBeforeCoreDeploy.js")} />
            <ApiPulumi src={infra("SupabaseApiPulumi.js")} />
            <ApiAfterBuild src={infra("CopySupabaseCaAfterApiBuild.js")} />
            <ApiBeforeWatch src={infra("UseLocalSupabaseCaInApiWatch.js")} />
        </>
    );
};
