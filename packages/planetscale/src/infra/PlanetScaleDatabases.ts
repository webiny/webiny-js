import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { PLANETSCALE_COMPONENT, PLANETSCALE_TENANT_STORAGE_COMPONENT } from "~/params.js";
import { PlanetScaleConfig, PlanetScaleTenantStorage } from "./PlanetScaleConfig.js";

/* One PlanetScale database of the config, named as its messages name it. */
interface PlanetScaleDatabaseUse {
    name: string;
    database: PlanetScaleConfig;
}

/**
 * The PlanetScale databases a project uses: the `<Infra.Core.PlanetScale />` database and each
 * `<Infra.Core.TenantStorage.PlanetScale>`'s. The AWS checks before a deploy and the standalone
 * checks before the server is watched or built refuse them when they aren't apart (`assertApart`).
 */
export class PlanetScaleDatabases {
    private constructor(private readonly uses: PlanetScaleDatabaseUse[]) {}

    static fromProjectConfig(projectConfig: IProjectConfigModel): PlanetScaleDatabases {
        const uses: PlanetScaleDatabaseUse[] = [];
        const database = PlanetScaleConfig.fromProjectConfig(projectConfig);
        if (database) {
            uses.push({ name: PLANETSCALE_COMPONENT, database });
        }
        for (const storage of PlanetScaleTenantStorage.allFromProjectConfig(projectConfig)) {
            uses.push({
                name: `${PLANETSCALE_TENANT_STORAGE_COMPONENT} "${storage.id}"`,
                database: storage.database
            });
        }
        return new PlanetScaleDatabases(uses);
    }

    /**
     * Refuses two databases in one schema of one branch, or one role pair in two schemas.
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
            const where = `${database.branchId}/${database.database}`;
            const schemaKey = `${where}/${database.schema}`;
            const other = schemas.get(schemaKey);
            if (other) {
                throw new GracefulError(
                    `${other} and ${name} both use the schema "${database.schema}" of the PlanetScale branch "${database.branchId}". Their tenants' data would mix: give each storage a schema of its own (\`schema\`), with a role pair of its own.`
                );
            }
            schemas.set(schemaKey, name);

            for (const role of [database.appRole, database.migratorRole]) {
                // Roles belong to a branch, not to a database: one role in two schemas is one key.
                const roleKey = `${database.branchId}/${role}`;
                const used = roles.get(roleKey);
                if (used && used.schema !== schemaKey) {
                    throw new GracefulError(
                        `${used.name} and ${name} both use the role "${role}" of the PlanetScale branch "${database.branchId}", for different schemas. Each storage needs a role pair of its own (\`appRole\`, \`migratorRole\`), so one storage's password can't reach another's data.`
                    );
                }
                roles.set(roleKey, { name, schema: schemaKey });
            }
        }
    }
}
