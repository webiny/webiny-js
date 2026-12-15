import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { getOsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { getBgDeploymentsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getBgDeploymentsConfigFromExtension.js";
import { SUPABASE_COMPONENT, SUPABASE_TENANT_STORAGE_COMPONENT } from "~/params.js";
import { SupabaseConfig, SupabaseTenantStorage } from "./SupabaseConfig.js";

const CONFIG_FILE = "webiny.config.tsx";

const refuse = (message: string, reason: string, other: string) => {
    return GracefulError.from(
        new Error(message),
        [reason, "", "Remove %s, or remove %s, from your %s config file."].join("\n"),
        other,
        SUPABASE_COMPONENT,
        CONFIG_FILE
    );
};

/* One Supabase database of the config, named as its messages name it. */
interface SupabaseDatabaseUse {
    name: string;
    database: SupabaseConfig;
}

const usesOf = (projectConfig: Parameters<typeof SupabaseConfig.fromProjectConfig>[0]) => {
    const uses: SupabaseDatabaseUse[] = [];
    const database = SupabaseConfig.fromProjectConfig(projectConfig);
    if (database) {
        uses.push({ name: SUPABASE_COMPONENT, database });
    }
    for (const storage of SupabaseTenantStorage.allFromProjectConfig(projectConfig)) {
        uses.push({
            name: `${SUPABASE_TENANT_STORAGE_COMPONENT} "${storage.id}"`,
            database: storage.database
        });
    }
    return uses;
};

/**
 * Two storages in one schema would write into each other's tables: tenants' data would mix, and
 * each storage's schema setup would change the other's. A role pair is the schema's owner and its
 * API user, so one pair in two schemas would let each storage's password reach the other's data.
 */
const assertDatabasesApart = (uses: SupabaseDatabaseUse[]): void => {
    const schemas = new Map<string, string>();
    const roles = new Map<string, { name: string; schema: string }>();

    for (const { name, database } of uses) {
        const where = `${database.projectRef}/${database.database}`;
        const schemaKey = `${where}/${database.schema}`;
        const other = schemas.get(schemaKey);
        if (other) {
            throw new GracefulError(
                `${other} and ${name} both use the schema "${database.schema}" of the Supabase project "${database.projectRef}". Their tenants' data would mix: give each storage a schema of its own (\`schema\`), with a role pair of its own.`
            );
        }
        schemas.set(schemaKey, name);

        for (const role of [database.appRole, database.migratorRole]) {
            // Roles belong to a project, not to a database: one role in two schemas is one key.
            const roleKey = `${database.projectRef}/${role}`;
            const used = roles.get(roleKey);
            if (used && used.schema !== schemaKey) {
                throw new GracefulError(
                    `${used.name} and ${name} both use the role "${role}" of the Supabase project "${database.projectRef}", for different schemas. Each storage needs a role pair of its own (\`appRole\`, \`migratorRole\`), so one storage's password can't reach another's data.`
                );
            }
            roles.set(roleKey, { name, schema: schemaKey });
        }
    }
};

/**
 * Stops `deploy core` when the project's Supabase databases (`<Infra.Supabase />` and each
 * `<Infra.TenantStorage.Supabase>`) are combined with settings they can't run with:
 *
 * - `<Infra.Supabase />` with `<Infra.AuroraPostgres />`: the API runs on one default database;
 * - `<Infra.Supabase />` with OpenSearch, or with blue-green deployments (which bring the Sync
 *   System): both are DynamoDB-only. A Supabase tenant storage is fine next to them: only the
 *   default storage runs on DynamoDB + OpenSearch;
 * - two of them in the same project and schema, or one role pair in two schemas
 *   (`assertDatabasesApart`).
 *
 * Tenant storages of any kind may sit next to either default. Their ids, the storages line and the
 * removal guard are `@webiny/project-aws`'s, for every kind of storage alike. Unlike Aurora, none of
 * them needs a VPC: the functions reach the pooler over the internet (through the VPC's NAT gateway
 * when they are in one).
 */
export class ValidateSupabaseBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();

        if (SupabaseConfig.fromProjectConfig(projectConfig)) {
            this.assertDefaultStorage(projectConfig);
        }

        assertDatabasesApart(usesOf(projectConfig));
    }

    private assertDefaultStorage(
        projectConfig: Parameters<typeof SupabaseConfig.fromProjectConfig>[0]
    ) {
        if (projectConfig.extensionsByType(AuroraPostgresCluster).length) {
            throw refuse(
                "Cannot deploy Supabase and Aurora Postgres together.",
                "The API runs on one default database: Supabase or an Aurora cluster. Use <Infra.TenantStorage.Supabase> for a Supabase database next to an Aurora default.",
                "<Infra.AuroraPostgres />"
            );
        }

        if (getOsConfigFromExtension(projectConfig)) {
            throw refuse(
                "Cannot deploy Postgres with OpenSearch enabled.",
                "OpenSearch only works with the DynamoDB database setup.",
                "<Infra.OpenSearch enabled />"
            );
        }

        const bgDeploymentsConfig = getBgDeploymentsConfigFromExtension(projectConfig);
        if (bgDeploymentsConfig && bgDeploymentsConfig.enabled) {
            throw refuse(
                "Cannot deploy Postgres with blue-green deployments.",
                "Blue-green deployments and the Sync System only work with the DynamoDB database setup.",
                "<Infra.BlueGreenDeployments enabled />"
            );
        }
    }
}

export const ValidateSupabaseBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidateSupabaseBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService]
});
