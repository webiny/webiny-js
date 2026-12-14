import type * as pulumi from "@pulumi/pulumi";
import {
    SUPABASE_DEFAULT_APP_ROLE,
    SUPABASE_DEFAULT_DATABASE,
    SUPABASE_DEFAULT_MIGRATOR_ROLE,
    SUPABASE_DEFAULT_POOL_SIZE,
    SUPABASE_SESSION_POOLER_PORT,
    SUPABASE_TRANSACTION_POOLER_PORT,
    SUPABASE_EXTENSION_TYPE,
    type SupabaseParams
} from "~/params.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { LAMBDA_SUPABASE_CA } from "./supabaseCa.js";

/**
 * The Supabase database of `<Infra.Supabase />`, with its defaults filled in, and how the API
 * functions connect to it. The two passwords only go into the Secrets Manager secrets the api app
 * creates (`createSupabaseSecrets`); the functions get the secrets' ARNs.
 */
export class SupabaseConfig {
    private constructor(
        public readonly poolerHost: string,
        public readonly projectRef: string,
        public readonly database: string,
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

    static fromParams(params: SupabaseParams): SupabaseConfig {
        return new SupabaseConfig(
            params.poolerHost,
            params.projectRef,
            params.database ?? SUPABASE_DEFAULT_DATABASE,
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
     * `<appRole>.<ref>`, over TLS verified against Supabase's root CA, which the api build puts into
     * every function's code (`CopySupabaseCaAfterApiBuild`). No password: the functions read it from
     * the app role's secret. No writer host: the schema setup gets its own settings
     * (`toSchemaSetupEnv`).
     */
    toLambdaEnv(appSecretArn: pulumi.Input<string>): Record<string, pulumi.Input<string>> {
        return {
            WEBINY_PG_HOST: this.poolerHost,
            WEBINY_PG_PORT: String(SUPABASE_TRANSACTION_POOLER_PORT),
            WEBINY_PG_DATABASE: this.database,
            WEBINY_PG_USER: this.poolerUser(this.appRole),
            WEBINY_PG_SECRET_ARN: appSecretArn,
            WEBINY_PG_SSL: "true",
            WEBINY_PG_SSL_CA: LAMBDA_SUPABASE_CA
        };
    }

    /**
     * The env only the schema-setup function gets, on top of the API's: the session pooler (5432),
     * which keeps one database connection for the whole setup, as `<migratorRole>.<ref>`, the role
     * that owns the schema, with the migrator's secret. Because that isn't the API's user, the
     * setup leaves the roles' settings alone: behind the pooler `idle_session_timeout` would only end
     * the pooler's own connections anyway.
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
}
