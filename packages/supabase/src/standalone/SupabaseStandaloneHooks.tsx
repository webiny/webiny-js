import React from "react";
import { createPathResolver } from "@webiny/project";
import { ApiBeforeBuild, ApiBeforeWatch } from "@webiny/project/extensions/index.js";

const standalone = createPathResolver(import.meta.dirname);

/**
 * The package's steps in a standalone project. `<Infra.Core.Supabase />` and every
 * `<Infra.Core.TenantStorage.Supabase>` render them; each reads all of the config's Supabase
 * databases itself, and the project SDK registers a step that several components name once.
 *
 * - `ValidateSupabaseBeforeApiWatch` and `ValidateSupabaseBeforeApiBuild`: before the server is
 *   watched or built, the same refusal as the AWS deploy's, for two storages in one schema or one
 *   role pair in two schemas.
 */
export const SupabaseStandaloneHooks = () => {
    return (
        <>
            <ApiBeforeWatch src={standalone("ValidateSupabaseBeforeApiWatch.js")} />
            <ApiBeforeBuild src={standalone("ValidateSupabaseBeforeApiBuild.js")} />
        </>
    );
};
