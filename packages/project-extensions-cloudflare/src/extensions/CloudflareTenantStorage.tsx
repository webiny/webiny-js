import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { CloudflareDatabaseSupport } from "./CloudflareDatabaseSupport.js";
import { cloudflareDatabaseSchema } from "./cloudflareDatabaseSchema.js";

/*
 * Internal: an extra storage tenants of a project on Cloudflare can be placed on. A Postgres
 * provider's own storage component renders one per storage.
 */
export const CloudflareTenantStorage = defineExtension({
    type: "Infra/CloudflareTenantStorage",
    tags: { runtimeContext: "project", hosting: "cloudflare" },
    description:
        "A Postgres database tenants of a project on Cloudflare can be placed on (internal).",
    multiple: true,
    paramsSchema: z.object({
        ...tenantStorageIdentitySchema,
        ...cloudflareDatabaseSchema
    }),
    render: () => {
        return <CloudflareDatabaseSupport />;
    }
});
