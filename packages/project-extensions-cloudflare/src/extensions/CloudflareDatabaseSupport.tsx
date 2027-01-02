import React from "react";
import { createPathResolver } from "@webiny/project";
import { ApiBeforeBuild } from "@webiny/project/extensions/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";

const root = createPathResolver(import.meta.dirname, "..");

/*
 * What every declared database needs: its definition, which the project SDK must know to read the
 * declaration back, and the checks before a build. Several databases may render it.
 */
export const CloudflareDatabaseSupport = () => {
    return (
        <>
            <ExtensionDefinitions src={root("definitions.js")} />
            <ApiBeforeBuild src={root("hooks", "ValidateDatabasesBeforeApiBuild.js")} />
        </>
    );
};
