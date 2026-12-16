import * as pulumi from "@pulumi/pulumi";
import type { ApiPulumiApp } from "./createApiPulumiApp.js";
import { TENANT_STORAGES_ENV } from "./ApiSchemaSetup.js";

/**
 * One storage's entry in the API functions' `WEBINY_TENANT_STORAGES`, as
 * `@webiny/api-composition-aws-pg`'s `createAwsPgTenantStorages` reads it. `connection` holds the
 * storage's `WEBINY_PG_*` settings under the default storage's names, and may give its schema setup
 * a connection of its own with the `WEBINY_PG_SETUP_*` ones. No password: only secret ARNs.
 */
export interface TenantStorageEntry {
    id: string;
    label: string;
    retired: boolean;
    type: "postgres";
    connection: Record<string, pulumi.Input<string>>;
}

/** Adds entries to a `WEBINY_TENANT_STORAGES` value (a JSON list), after the ones it has. */
const appendEntries = (current: string | undefined, entries: unknown[]): string => {
    const existing = current ? (JSON.parse(current) as unknown[]) : [];
    return JSON.stringify([...existing, ...entries]);
};

/**
 * For an external storage's provider (`ExternalTenantStorage`): adds its storages' entries to
 * `WEBINY_TENANT_STORAGES`, after the core's clusters, on every API function that connects to a
 * database. Call it from an `ApiPulumi` extension, which runs after the api app's program and before
 * any resource is created:
 *
 * - `graphql`, `graphql-stream`, `background-task` and `schema-setup` get it here;
 * - the file-download and web functions read `graphql`'s env as it is when it's created, so they
 *   get it from there.
 *
 * The api app sets `WEBINY_TENANT_STORAGES` on those functions whenever the config declares a
 * storage, and the schema-setup function exists then too, so the entries always have a place.
 */
export const addTenantStorageEntries = (
    app: ApiPulumiApp,
    entries: Array<pulumi.Input<TenantStorageEntry>>
): void => {
    if (!entries.length) {
        return;
    }
    const { graphql, graphqlStream, backgroundTask, schemaSetup } = app.resources;
    const resolved = pulumi.all(entries.map(entry => pulumi.output(entry)));

    const functions = [
        graphql.functions.graphql,
        graphqlStream.functions.graphqlStream,
        backgroundTask.backgroundTask,
        ...(schemaSetup ? [schemaSetup.functions.schemaSetup] : [])
    ];
    for (const fn of functions) {
        fn.config.environment(environment => ({
            ...environment,
            variables: {
                ...environment?.variables,
                [TENANT_STORAGES_ENV]: pulumi
                    .all([pulumi.output(environment?.variables?.[TENANT_STORAGES_ENV]), resolved])
                    .apply(([current, added]) => appendEntries(current, added))
            }
        }));
    }
};
