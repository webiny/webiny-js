import type { Knex } from "knex";
import type { RegisterApiRequestStackConfig } from "@webiny/api-composition-core";

export type PgSettings = Record<string, string | undefined>;

export interface CloudflareApiConfig {
    extensions: RegisterApiRequestStackConfig["extensions"];
    // False in a project whose default storage is one of its tenant storages. Default: true.
    mainStorage?: boolean;
    tenantStorages?: {
        ids: string[];
        // The tenant storage that is the default one, in a project without a main storage.
        defaultId?: string;
    };
    // Opens a connection pool from the `WEBINY_PG_*` settings. Default: `createPgConnection`.
    connect?: (settings: PgSettings) => Knex;
}
