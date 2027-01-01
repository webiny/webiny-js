import React from "react";
import { z } from "zod";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { defineExtension } from "@webiny/project/extensions/index.js";

/**
 * Stores self-hosted auth logins (credentials and password reset codes) in the API's SQL storage.
 * Add it next to `<SelfHostedAuth />` in a project whose API runs on a SQL storage
 * (`<Infra.Core.Sqlite>`, `<Infra.Core.Postgres>`, `<Infra.Core.Pglite>`).
 */
export const SelfHostedAuthSql = defineExtension({
    type: "Project/SelfHostedAuthSql",
    tags: { runtimeContext: "project", hosting: ["standalone", "cloudflare"] },
    description: "Store self-hosted auth logins in the API's SQL storage.",
    paramsSchema: z.object({}),
    render: () => {
        return (
            <ApiExtension
                src={import.meta.dirname + "/SelfHostedAuthSqlExtension.js"}
                exportName={"SelfHostedAuthSqlExtension"}
            />
        );
    }
});
