import * as pulumi from "@pulumi/pulumi";
import type { ApiPulumiApp } from "./createApiPulumiApp.js";

/**
 * One storage's entry in the API's tenant storages' secret (`ApiTenantStoragesSecret`), as
 * `@webiny/api-composition-aws-pg`'s `createAwsPgTenantStorages` reads it. `connection` holds the
 * storage's `WEBINY_PG_*` settings under the default storage's names, and may give its schema setup
 * a connection of its own with the `WEBINY_PG_SETUP_*` ones. No password: only secret ARNs.
 */
export interface TenantStorageEntry {
    id: string;
    label: string;
    retired: boolean;
    /** Only on the default storage: the API runs root on it. */
    default?: boolean;
    type: "postgres";
    connection: Record<string, pulumi.Input<string>>;
}

/** Adds entries to the secret's value (a JSON list), after the ones it has. */
const appendEntries = (current: string | undefined, entries: unknown[]): string => {
    const existing = current ? (JSON.parse(current) as unknown[]) : [];
    return JSON.stringify([...existing, ...entries]);
};

/**
 * For an external storage's provider (`ExternalTenantStorage`): adds its storages' entries to the
 * secret every API function reads its extra storages from, after the core's clusters. Call it from
 * an `ApiPulumi` extension, which runs after the api app's program and before any resource is
 * created. The api app creates the secret whenever the config declares a storage, so the entries
 * always have a place.
 */
export const addTenantStorageEntries = (
    app: ApiPulumiApp,
    entries: Array<pulumi.Input<TenantStorageEntry>>
): void => {
    if (!entries.length) {
        return;
    }
    const { tenantStoragesSecret } = app.resources;
    if (!tenantStoragesSecret) {
        throw new Error(
            "The api app has no tenant storages' secret, which the API reads their connections from: the project's config declares no tenant storage."
        );
    }

    const resolved = pulumi.all(entries.map(entry => pulumi.output(entry)));
    tenantStoragesSecret.version.config.secretString(current =>
        resolved.apply(added => appendEntries(current, added))
    );
};
