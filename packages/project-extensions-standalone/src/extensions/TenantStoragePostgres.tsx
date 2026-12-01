import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { postgresConnectionSchema } from "./Postgres.js";

const paramsSchema = z.object({
    ...tenantStorageIdentitySchema,
    ...postgresConnectionSchema
});

export type TenantStoragePostgresParams = z.infer<typeof paramsSchema>;

/**
 * An extra storage tenants can be placed on: a Postgres server the project runs, reached with the
 * same connection details as `<Infra.Postgres>`. Nothing is provisioned. Only tenants whose
 * `settings.storage` names its `id` run on it; root and every other tenant stay on the default
 * storage (the database `<Infra.Sqlite>`, `<Infra.Postgres>` or `<Infra.Pglite>` picks).
 *
 * Tenants on it need the Postgres CMS and folder modules (`<HeadlessCmsPg />`, `<AcoPg />`), which
 * register only for tenants on a Postgres storage, so a SQLite default keeps its own CMS.
 *
 * The API reads the declared storages from `WEBINY_TENANT_STORAGES`, which `webiny watch` and
 * `webiny-standalone serve` set from the config. Retire a storage (`retired`) before removing its
 * declaration: the server refuses to start when a storage that wasn't retired disappears.
 */
export const TenantStoragePostgres = defineExtension({
    type: "Infra/TenantStorage/Postgres",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description:
        "Declare an extra Postgres storage tenants can be placed on, by its connection details (standalone hosting type).",
    multiple: true,
    paramsSchema
});
