import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { MainStorages } from "@webiny/project/mainStorage/index.js";
import {
    DeclaredStorages,
    type TenantStorageDeclaration
} from "@webiny/project/tenantStorages/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { resolvePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { type ResolvedPglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { PGLITE_CONNECTION } from "../serve/pgliteConnection.js";
import { resolveTenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { toTenantStoragePostgresConnectionEnv } from "@webiny/project-extensions-standalone/extensions/index.js";

export type ServerDbDriver = "sqlite" | "postgres";

/**
 * An extra storage tenants can be placed on (`<Infra.Core.TenantStorage.Postgres>`,
 * `<Infra.Core.TenantStorage.Pglite>`). Every one is Postgres to the api.
 */
export interface StandaloneTenantStorage extends TenantStorageDeclaration {
    /**
     * The connection, under the `WEBINY_PG_*` names the api's Postgres connection reads. A PGlite
     * storage's has no port until its database starts, unless one is configured.
     */
    connection: Record<string, string>;
    /** Set for `<Infra.Core.TenantStorage.Pglite>`: the database `watch` / `serve` start for it. */
    pglite?: ResolvedPglite;
}

/**
 * The api's databases. The main storage's driver picks the storage too: SQLite runs the SQLite
 * storage (`@webiny/api-storage-sqlite`), Postgres and PGlite the Postgres storage
 * (`@webiny/api-storage-pg`). Tenant storages are always Postgres. Without a main storage, one of
 * them is the default (`isDefault`).
 */
export interface StandaloneDatabase {
    /** The main storage's driver. `null`: the config declares tenant storages only. */
    driver: ServerDbDriver | null;
    /** The main storage's family, as the storages line shows it. `null` without a main storage. */
    family: "SQLite" | "Postgres" | "PGlite" | null;
    /** Set for `<Infra.Core.Pglite>`: the database `watch` / `serve` start for the api. */
    pglite?: ResolvedPglite;
    /** The tenant storages, in the order the config declares them. */
    tenantStorages: StandaloneTenantStorage[];
    /** Every storage the config declares, to ask about them as a whole: which is the default one. */
    storages: DeclaredStorages;
}

/**
 * Resolve the standalone databases from the DB infra extensions declared in webiny.config.tsx: the
 * main storage (`<Infra.Core.Sqlite>`, `<Infra.Core.Postgres>`, `<Infra.Core.Pglite>` or a Postgres
 * provider's, e.g. `<Infra.Core.Supabase>`), and the tenant storages
 * (`<Infra.Core.TenantStorage.Postgres>`, `<Infra.Core.TenantStorage.Pglite>`, any number, each
 * with an id of its own). Exactly one is the default: the main storage, or the tenant storage marked
 * with `default`. Fails loud on a config that can't run.
 *
 * Queried without tags: the Infra.* extensions are project-level, not tagged to a specific app, so an
 * app-scoped config query would filter them out.
 */
export const getStandaloneDatabase = async (
    getProjectConfigService: GetProjectConfigService.Interface
): Promise<StandaloneDatabase> => {
    const projectConfig = await getProjectConfigService.execute();

    const sqlite = projectConfig.extensionsByType(Sqlite);
    const postgres = projectConfig.extensionsByType(Postgres);
    const pglite = projectConfig.extensionsByType(Pglite);

    const tenantStorages: StandaloneTenantStorage[] = [
        ...projectConfig.extensionsByType(TenantStoragePostgres).map(({ params }) => ({
            id: params.id,
            label: params.label,
            retired: params.retired === true,
            isDefault: params.default,
            family: "Postgres",
            component: `<Infra.Core.TenantStorage.Postgres id="${params.id}">`,
            connection: toTenantStoragePostgresConnectionEnv(params)
        })),
        ...projectConfig.extensionsByType(TenantStoragePglite).map(({ params }) => {
            const resolved = resolveTenantStoragePglite(params);
            return {
                id: params.id,
                label: params.label,
                retired: params.retired === true,
                isDefault: params.default,
                family: "PGlite",
                component: `<Infra.Core.TenantStorage.Pglite id="${params.id}">`,
                connection: {
                    ...PGLITE_CONNECTION,
                    ...(resolved.port !== null ? { WEBINY_PG_PORT: String(resolved.port) } : {})
                },
                pglite: resolved
            };
        })
    ];
    const storages = DeclaredStorages.from({
        mainStorages: MainStorages.fromProjectConfig(projectConfig),
        tenantStorages
    });
    storages.assertIds();
    storages.assertOneDefault();

    if (pglite.length > 0) {
        return {
            driver: "postgres",
            family: "PGlite",
            pglite: resolvePglite(pglite[0].params),
            tenantStorages,
            storages
        };
    }
    if (postgres.length > 0) {
        return { driver: "postgres", family: "Postgres", tenantStorages, storages };
    }
    if (sqlite.length > 0) {
        return { driver: "sqlite", family: "SQLite", tenantStorages, storages };
    }
    if (storages.getDefaultTenantStorage()) {
        return { driver: null, family: null, tenantStorages, storages };
    }
    throw new Error(
        'No database configured. Add <Infra.Core.Pglite />, <Infra.Core.Postgres ... /> or <Infra.Core.Sqlite filename="..." /> to webiny.config, or, in a new project, mark one of its <Infra.Core.TenantStorage.*> storages with `default`.'
    );
};
