import React from "react";
import path from "node:path";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { tenantStorageIdentitySchema } from "@webiny/project/tenantStorages/index.js";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project.js";
import { AcoPg } from "@webiny/api-aco-pg/project.js";
import { type ResolvedPglite } from "./Pglite.js";

const paramsSchema = z.object({
    ...tenantStorageIdentitySchema,
    dataDir: z
        .string()
        .optional()
        .describe(
            'Folder the database is kept in (absolute, or relative to the project root). Defaults to "./.webiny/pglite-<id>".'
        ),
    port: z
        .number()
        .optional()
        .describe(
            "Local port the database listens on. When omitted, the first free port is used, picked each time `watch` / `serve` start. A configured port is used as is, and startup fails if it is busy."
        )
});

export type TenantStoragePgliteParams = z.infer<typeof paramsSchema>;

/** The params with defaults applied and the data folder made absolute (against the project root). */
export const resolveTenantStoragePglite = (params: TenantStoragePgliteParams): ResolvedPglite => {
    const dataDir = params.dataDir ?? `./.webiny/pglite-${params.id}`;
    return {
        port: params.port ?? null,
        dataDir: path.isAbsolute(dataDir) ? dataDir : path.join(process.cwd(), dataDir)
    };
};

/*
 * An extra storage for local work: a PGlite database (Postgres compiled to WebAssembly) that
 * `webiny watch` and `webiny-standalone serve` start next to the api, one per declaration, each with
 * its own port and data folder. With `<Infra.Core.Sqlite>` as the default storage, it lets one
 * machine run root on SQLite and tenants on Postgres.
 *
 * Only tenants whose `settings.storage` names its `id` run on it. It renders the Postgres CMS and
 * folder modules they need, which register only for tenants on a Postgres storage. A deployed build
 * never starts it: for a deployment, declare `<Infra.Core.TenantStorage.Postgres>` with your server
 * instead.
 */
export const TenantStoragePglite = defineExtension({
    type: "Infra/TenantStorage/Pglite",
    tags: { runtimeContext: "project", hosting: "standalone" },
    description:
        "Declare an extra PGlite storage tenants can be placed on, for local development (standalone hosting type).",
    multiple: true,
    paramsSchema,
    render: () => {
        return (
            <>
                <HeadlessCmsPg />
                <AcoPg />
            </>
        );
    }
});
