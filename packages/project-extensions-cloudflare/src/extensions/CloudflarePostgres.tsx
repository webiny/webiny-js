import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { MainStorage } from "@webiny/project/extensions/index.js";
import { CloudflareDatabaseSupport } from "./CloudflareDatabaseSupport.js";
import { cloudflareDatabaseSchema } from "./cloudflareDatabaseSchema.js";

/*
 * Internal: the main storage of a project on Cloudflare. A Postgres provider's own component renders
 * it, and the deploy reads it back with `CloudflareDatabases`.
 */
export const CloudflarePostgres = defineExtension({
    type: "Infra/CloudflarePostgres",
    tags: { runtimeContext: "project", hosting: "cloudflare" },
    description: "The Postgres database a project on Cloudflare runs on (internal).",
    paramsSchema: z.object(cloudflareDatabaseSchema),
    render: ({ component }) => {
        return (
            <>
                <MainStorage component={component} />
                <CloudflareDatabaseSupport />
            </>
        );
    }
});
