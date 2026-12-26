import { z } from "zod";
import { GracefulError } from "~/GracefulError.js";

/**
 * The id of the deploy's own storage, as the API knows it. The default storage has no component of
 * its own (it's whichever database the config picks), so no `Infra.Core.TenantStorage.*` may take
 * it.
 */
export const DEFAULT_TENANT_STORAGE_ID = "default";

/** A lowercase slug: letters, digits and single dashes between them. */
const TENANT_STORAGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The params every `Infra.Core.TenantStorage.*` component takes, next to its connection. A tenant's
 * `settings.storage` stores the `id`, so it can't change once a tenant runs on it.
 */
export const tenantStorageIdentitySchema = {
    id: z
        .string()
        .describe(
            'The storage\'s id, stored in each tenant placed on it. A lowercase slug (e.g. "pg-eu"); never "default", which is the default storage\'s. Can\'t change once tenants run on it.'
        ),
    label: z.string().describe("The name the Tenant Manager shows for the storage."),
    retired: z
        .boolean()
        .optional()
        .describe(
            "A retired storage is no longer offered for new tenants, and tenants already on it keep running. Retire a storage before removing its declaration."
        )
};

/** One extra storage, as the config declares it. */
export interface TenantStorageDeclaration {
    id: string;
    label: string;
    retired: boolean;
    /** The storage's family as a person reads it: "Postgres", "PGlite", "Aurora Postgres". */
    family: string;
    /**
     * The component that declares it, for error messages: `<Infra.Core.TenantStorage.Postgres>`.
     */
    component: string;
}

/**
 * Every declared storage needs an id of its own that a tenant's `settings.storage` can hold: a
 * lowercase slug, not the default storage's id, and not another storage's. Checked across all
 * `Infra.Core.TenantStorage.*` components, so a Postgres and a PGlite storage can't share one
 * either.
 */
export const assertTenantStorageIds = (declarations: TenantStorageDeclaration[]): void => {
    const seen = new Map<string, string>();
    for (const declaration of declarations) {
        const { id, component } = declaration;
        if (id === DEFAULT_TENANT_STORAGE_ID) {
            throw new GracefulError(
                `${component} can't use the id "${DEFAULT_TENANT_STORAGE_ID}": it is the default storage's, the database the config picks with its own component. Give the storage another id.`
            );
        }
        if (!TENANT_STORAGE_ID.test(id)) {
            throw new GracefulError(
                `${component} has the id "${id}", which isn't a lowercase slug. Use lowercase letters, digits and single dashes, e.g. "pg-eu".`
            );
        }
        const other = seen.get(id);
        if (other) {
            throw new GracefulError(
                `${other} and ${component} both have the id "${id}". Each storage needs an id of its own.`
            );
        }
        seen.set(id, component);
    }
};

export interface StoragesLineParams {
    /** The default storage's family: "SQLite", "DynamoDB + OpenSearch", ... */
    defaultFamily: string;
    storages: Pick<TenantStorageDeclaration, "id" | "label" | "retired" | "family">[];
}

/**
 * The one line the CLI prints at start, so the config's storages can be read at a glance:
 * `Storages: default = SQLite (root); local-pg = PGlite "Local Postgres"`. Retired storages are
 * marked `(retired)`.
 */
export const formatStoragesLine = (params: StoragesLineParams): string => {
    const parts = [`${DEFAULT_TENANT_STORAGE_ID} = ${params.defaultFamily} (root)`];
    for (const storage of params.storages) {
        const retired = storage.retired ? " (retired)" : "";
        parts.push(`${storage.id} = ${storage.family} "${storage.label}"${retired}`);
    }
    return `Storages: ${parts.join("; ")}`;
};
