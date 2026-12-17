import type * as pulumi from "@pulumi/pulumi";
import {
    SUPABASE_DEFAULT_APP_ROLE,
    SUPABASE_DEFAULT_DATABASE,
    SUPABASE_DEFAULT_MIGRATOR_ROLE,
    SUPABASE_DEFAULT_POOL_SIZE,
    SUPABASE_DEFAULT_SCHEMA,
    SUPABASE_SESSION_POOLER_PORT,
    SUPABASE_TRANSACTION_POOLER_PORT,
    SUPABASE_EXTENSION_TYPE,
    SUPABASE_TENANT_STORAGE_EXTENSION_TYPE,
    type SupabaseParams,
    type TenantStorageSupabaseParams
} from "~/params.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type { TenantStorageEntry } from "@webiny/project-aws/pulumi/apps/api/ApiTenantStorages.js";
import { LAMBDA_SUPABASE_CA } from "./supabaseCa.js";

/**
 * A Supabase database Webiny runs on (the default storage's, `<Infra.Supabase />`, or an extra
 * storage's, `<Infra.TenantStorage.Supabase>`), with its defaults filled in, and how the API
 * functions connect to it. The two passwords only go into the Secrets Manager secrets the api app
 * creates (`createSupabaseSecrets`); the functions get the secrets' ARNs.
 */
export class SupabaseConfig {
    private constructor(
        public readonly poolerHost: string,
        public readonly projectRef: string,
        public readonly database: string,
        /** The schema its tables live in, which every connection sends as its `search_path`. */
        public readonly schema: string,
        public readonly appRole: string,
        public readonly appPassword: string,
        public readonly migratorRole: string,
        public readonly migratorPassword: string,
        /** The web function's connection pool size. */
        public readonly poolSize: number
    ) {}

    /** The project's `<Infra.Supabase />`, or `undefined` when it has none. */
    static fromProjectConfig(projectConfig: IProjectConfigModel): SupabaseConfig | undefined {
        const [extension] = projectConfig.extensionsByType(SUPABASE_EXTENSION_TYPE);
        if (!extension) {
            return undefined;
        }
        return SupabaseConfig.fromParams(extension.params as SupabaseParams);
    }

    static fromParams(
        params: Omit<SupabaseParams, "poolSize"> & { poolSize?: number }
    ): SupabaseConfig {
        return new SupabaseConfig(
            params.poolerHost,
            params.projectRef,
            params.database ?? SUPABASE_DEFAULT_DATABASE,
            params.schema ?? SUPABASE_DEFAULT_SCHEMA,
            params.appRole ?? SUPABASE_DEFAULT_APP_ROLE,
            params.appPassword,
            params.migratorRole ?? SUPABASE_DEFAULT_MIGRATOR_ROLE,
            params.migratorPassword,
            params.poolSize ?? SUPABASE_DEFAULT_POOL_SIZE
        );
    }

    /** The `<role>.<ref>` user the shared pooler routes a login by. */
    poolerUser(role: string): string {
        return `${role}.${this.projectRef}`;
    }

    /**
     * The env an API function connects with: the project's transaction pooler (6543) as
     * `<appRole>.<ref>`, in the configured schema, over TLS verified against Supabase's root CA,
     * which the api build puts into every function's code (`CopySupabaseCaAfterApiBuild`). No
     * password: the functions read it from the app role's secret. No writer host: the schema setup
     * gets its own settings (`toSchemaSetupEnv`).
     */
    toLambdaEnv(appSecretArn: pulumi.Input<string>): Record<string, pulumi.Input<string>> {
        return {
            WEBINY_PG_HOST: this.poolerHost,
            WEBINY_PG_PORT: String(SUPABASE_TRANSACTION_POOLER_PORT),
            WEBINY_PG_DATABASE: this.database,
            WEBINY_PG_USER: this.poolerUser(this.appRole),
            WEBINY_PG_SECRET_ARN: appSecretArn,
            WEBINY_PG_SSL: "true",
            WEBINY_PG_SSL_CA: LAMBDA_SUPABASE_CA,
            WEBINY_PG_SCHEMA: this.schema
        };
    }

    /**
     * The settings the schema setup connects with on top of the API's: the session pooler (5432),
     * which keeps one database connection for the whole setup, as `<migratorRole>.<ref>`, the role
     * that owns the schema, with the migrator's secret. Because that isn't the API's user, the
     * setup leaves the roles' settings alone: behind the pooler `idle_session_timeout` would only end
     * the pooler's own connections anyway. The default storage's go into the schema-setup function's
     * env only; an extra storage's into its entry (`SupabaseTenantStorage.toEntry`).
     */
    toSchemaSetupEnv(
        migratorSecretArn: pulumi.Input<string>
    ): Record<string, pulumi.Input<string>> {
        return {
            WEBINY_PG_SETUP_PORT: String(SUPABASE_SESSION_POOLER_PORT),
            WEBINY_PG_SETUP_USER: this.poolerUser(this.migratorRole),
            WEBINY_PG_SETUP_SECRET_ARN: migratorSecretArn
        };
    }

    /**
     * The settings a standalone server's Postgres connection reads on top of `<Infra.Postgres>`'s:
     * the schema, the pool size, and the schema setup's own connection (`WEBINY_PG_SETUP_*`, read by
     * `createPgStorage` in `@webiny/api-storage-pg`), through the session pooler (5432) as
     * `<migratorRole>.<ref>`. A standalone server has no secrets to read, so the migrator's password
     * goes into its env, as `<Infra.Postgres>`'s does.
     */
    toStandaloneEnv(): Record<string, string> {
        return {
            WEBINY_PG_SCHEMA: this.schema,
            WEBINY_PG_POOL_MAX: String(this.poolSize),
            WEBINY_PG_SETUP_PORT: String(SUPABASE_SESSION_POOLER_PORT),
            WEBINY_PG_SETUP_USER: this.poolerUser(this.migratorRole),
            WEBINY_PG_SETUP_PASSWORD: this.migratorPassword
        };
    }
}

/**
 * One `<Infra.TenantStorage.Supabase>`: an extra storage tenants can be placed on, in a Supabase
 * database of its own (another project, or another schema of the same project).
 */
export class SupabaseTenantStorage {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly retired: boolean,
        public readonly database: SupabaseConfig
    ) {}

    /** Every `<Infra.TenantStorage.Supabase>` in the config, in the order it declares them. */
    static allFromProjectConfig(projectConfig: IProjectConfigModel): SupabaseTenantStorage[] {
        return projectConfig
            .extensionsByType(SUPABASE_TENANT_STORAGE_EXTENSION_TYPE)
            .map(extension =>
                SupabaseTenantStorage.fromParams(extension.params as TenantStorageSupabaseParams)
            );
    }

    static fromParams(params: TenantStorageSupabaseParams): SupabaseTenantStorage {
        return new SupabaseTenantStorage(
            params.id,
            params.label,
            params.retired === true,
            SupabaseConfig.fromParams(params)
        );
    }

    /**
     * The most bytes the storage's entry (`toEntry`) takes in `WEBINY_TENANT_STORAGES`, with the two
     * secrets' ARNs as long as AWS makes them: the deploy budgets the API functions' 4 KB of env with
     * it before it creates anything.
     */
    estimateEntrySize(): number {
        const arn = (role: string) =>
            `arn:aws:secretsmanager:xx-xxxxxxxxx-1:xxxxxxxxxxxx:secret:xxxxxxxx-storage-${this.id}-supabase-${role}-pg-xxxxxx`;
        return Buffer.byteLength(JSON.stringify(this.toEntry(arn("app"), arn("migrator"))), "utf8");
    }

    /**
     * The storage's entry in the API functions' `WEBINY_TENANT_STORAGES`: the API's connection, as
     * the default storage's (`toLambdaEnv`), and the schema setup's (`toSchemaSetupEnv`), which only
     * the schema setup's role can read the password of. No pool size: every function gives each
     * storage its own (the web function the default storage's, the plain functions 1).
     */
    toEntry(
        appSecretArn: pulumi.Input<string>,
        migratorSecretArn: pulumi.Input<string>
    ): TenantStorageEntry {
        return {
            id: this.id,
            label: this.label,
            retired: this.retired,
            type: "postgres",
            connection: {
                ...this.database.toLambdaEnv(appSecretArn),
                ...this.database.toSchemaSetupEnv(migratorSecretArn)
            }
        };
    }
}
