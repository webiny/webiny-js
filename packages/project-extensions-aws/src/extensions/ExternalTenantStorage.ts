import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";

export const externalTenantStorageParamsSchema = z.object({
    ...tenantStorageIdentitySchema,
    family: z
        .string()
        .min(1)
        .describe(
            "How the deploy names the storage's family, e.g. in its storages line: a Postgres provider's own name, like `Acme Postgres`."
        ),
    component: z
        .string()
        .min(1)
        .describe(
            "How a project config declares the storage, e.g. `<Infra.TenantStorage.Acme>`, for the deploy's messages about it."
        ),
    envSize: z
        .number()
        .int()
        .positive()
        .optional()
        .describe(
            "The most bytes the storage's entry in the API functions' `WEBINY_TENANT_STORAGES` takes, with its secret ARNs as long as AWS makes them. The deploy checks every storage's entry fits in Lambda's 4 KB before it creates anything. Default: an Aurora storage's."
        )
});

export type ExternalTenantStorageParams = z.infer<typeof externalTenantStorageParamsSchema>;

/**
 * Internal: an extra storage tenants can be placed on, in a Postgres database the project connects
 * to but Webiny doesn't create. A Postgres provider's own storage component renders one per storage,
 * and brings everything specific to the provider itself: the storage's entry in the API functions'
 * `WEBINY_TENANT_STORAGES` (`addTenantStorageEntries` in `@webiny/project-aws`), the secrets its
 * passwords live in, and any deploy checks.
 *
 * What the deploy does with it is what it does for every extra storage: checks its id with the
 * others' (unique across every kind of storage), prints it in the storages line, records it in the
 * core stack output so removing it unretired is refused (`EnsureStoragesNotRemoved`), builds the
 * API with the tenant storages' entry, and has the schema setup set it up. It adds nothing to the
 * core app: no cluster, no RDS Proxy, no VPC.
 */
export const ExternalTenantStorage = defineExtension({
    type: "Infra/ExternalTenantStorage",
    tags: { runtimeContext: "project", hosting: "aws" },
    description:
        "An extra storage tenants can be placed on, in a Postgres database Webiny doesn't create (internal).",
    multiple: true,
    paramsSchema: externalTenantStorageParamsSchema
});
