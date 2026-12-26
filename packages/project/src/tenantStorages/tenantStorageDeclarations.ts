import { z } from "zod";

/**
 * The id of a project's main storage, as the API knows it. A main storage is declared without an id
 * (`<Infra.Core.DynamoDb />`, `<Infra.Core.Postgres />`, ...), so no `Infra.Core.TenantStorage.*` may
 * take it. It says nothing about which storage is the default one.
 */
export const MAIN_STORAGE_ID = "default";

/**
 * The params every `Infra.Core.TenantStorage.*` component takes, next to its connection. A tenant's
 * `settings.storage` stores the `id`, so it can't change once a tenant runs on it.
 */
export const tenantStorageIdentitySchema = {
    id: z
        .string()
        .describe(
            "The storage's id, stored in each tenant placed on it. A lowercase slug (e.g. \"pg-eu\"); never \"default\", which is a main storage's. It is only a name: it doesn't make the storage the default one. Can't change once tenants run on it."
        ),
    label: z.string().describe("The name the Tenant Manager shows for the storage."),
    retired: z
        .boolean()
        .optional()
        .describe(
            "A retired storage is no longer offered for new tenants, and tenants already on it keep running. Retire a storage before removing its declaration."
        ),
    default: z
        .boolean()
        .optional()
        .describe(
            "Makes this the project's default storage: it holds the root tenant and every tenant's record, and the project declares no main storage. For new projects only: it can't be set, moved or cleared once the project has data. One storage at most, and never a retired one."
        )
};

/** One extra storage, as the config declares it. */
export interface TenantStorageDeclaration {
    id: string;
    label: string;
    retired: boolean;
    /** Marked with `default`: the project's default storage, in place of a main one. */
    isDefault?: boolean;
    /** The storage's family as a person reads it: "Postgres", "PGlite", "Aurora Postgres". */
    family: string;
    /**
     * The component that declares it, for error messages: `<Infra.Core.TenantStorage.Postgres>`.
     */
    component: string;
}
