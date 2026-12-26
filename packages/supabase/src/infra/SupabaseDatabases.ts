import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { SUPABASE_COMPONENT, SUPABASE_TENANT_STORAGE_COMPONENT } from "~/params.js";
import { SupabaseConfig, SupabaseTenantStorage } from "./SupabaseConfig.js";

/* One Supabase database of the config, named as its messages name it. */
interface SupabaseDatabaseUse {
    name: string;
    database: SupabaseConfig;
}

/**
 * The Supabase databases a project uses: the `<Infra.Core.Supabase />` database and each
 * `<Infra.Core.TenantStorage.Supabase>`'s. The AWS check before `deploy core` and the standalone
 * checks before the server is watched or built refuse them when they aren't apart (`assertApart`).
 */
export class SupabaseDatabases {
    private constructor(private readonly uses: SupabaseDatabaseUse[]) {}

    static fromProjectConfig(projectConfig: IProjectConfigModel): SupabaseDatabases {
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
        return new SupabaseDatabases(uses);
    }

    /**
     * Refuses two databases in one schema of one project, or one role pair in two schemas.
     *
     * Two storages in one schema would write into each other's tables: tenants' data would mix, and
     * each storage's schema setup would change the other's. A role pair is the schema's owner and
     * its API user, so one pair in two schemas would let each storage's password reach the other's
     * data.
     */
    assertApart(): void {
        const schemas = new Map<string, string>();
        const roles = new Map<string, { name: string; schema: string }>();

        for (const { name, database } of this.uses) {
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
    }
}
