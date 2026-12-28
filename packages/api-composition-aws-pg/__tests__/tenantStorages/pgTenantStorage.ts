import knexLib, { type Knex } from "knex";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import {
    CreateTenantUseCase,
    InstallTenantUseCase,
    TenantScope
} from "@webiny/api-core/exports/api/tenancy.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import {
    GlobalKeyValueStore,
    KeyValueStore
} from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { AuditLogsStorage } from "@webiny/api-audit-logs/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/abstractions.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/abstractions.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/abstractions.js";
import { HeadlessCmsPgExtension } from "@webiny/api-headless-cms-pg";
import { AcoPgExtension } from "@webiny/api-aco-pg";
import { createAwsPgTenantStorages } from "~/index.js";
import type { CreateAwsPgTenantStoragesOptions } from "~/index.js";

/**
 * An extra Postgres storage for the AWS handlers' tests: a PGlite database served over the wire
 * protocol, declared as `WEBINY_TENANT_STORAGES` declares an Aurora cluster, and a probe extension to
 * create tenants on it and see where their data goes.
 */

/**
 * The Postgres modules `<Infra.Core.TenantStorage.AuroraPostgres>` renders (`<HeadlessCmsPg />`,
 * `<AcoPg />`).
 */
export const postgresModules = [
    createRegisterExtensionPlugin(ctx => {
        HeadlessCmsPgExtension.register(ctx.container);
    }),
    createRegisterExtensionPlugin(ctx => {
        AcoPgExtension.register(ctx.container);
    })
];

class FullAccess implements Authorizer.Interface {
    async authorize(): Promise<SecurityPermission[]> {
        return [{ name: "*" }];
    }
}

/* The tests have no identity provider: the anonymous caller gets every permission. */
export const grantFullAccess = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        Authorizer.createImplementation({ implementation: FullAccess, dependencies: [] })
    );
});

export interface StartedPglite {
    /** A new connection to it, pool of one: it serves one connection at a time. */
    createKnex(): Knex;
    /** The `WEBINY_PG_*` settings of the storage, as the deploy puts them in `WEBINY_TENANT_STORAGES`. */
    connection: Record<string, string>;
    stop(): Promise<void>;
}

export const startPglite = async (): Promise<StartedPglite> => {
    const db = await PGlite.create();
    // The API keeps its connection open; the test reads the database on another one.
    const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 4 });
    await server.start();
    const port = (server as unknown as { port: number }).port;

    const clients: Knex[] = [];
    const createKnex = (): Knex => {
        const knex = knexLib({
            client: "pg",
            connection: {
                host: "127.0.0.1",
                port,
                user: "postgres",
                password: "postgres",
                database: "postgres"
            },
            pool: { min: 0, max: 1 }
        });
        clients.push(knex);
        return knex;
    };

    return {
        createKnex,
        connection: {
            WEBINY_PG_HOST: "127.0.0.1",
            WEBINY_PG_WRITER_HOST: "127.0.0.1",
            WEBINY_PG_PORT: String(port),
            WEBINY_PG_USER: "postgres",
            WEBINY_PG_DATABASE: "postgres"
        },
        stop: async () => {
            await Promise.all(clients.map(knex => knex.destroy()));
            await server.stop();
            await db.close();
        }
    };
};

/**
 * The extra storages, as the API on AWS builds them from `WEBINY_TENANT_STORAGES`, each on its
 * PGlite: the requests' connection and the schema setup's.
 */
export const pgTenantStorages = (storages: Record<string, StartedPglite>) => {
    return createAwsPgTenantStorages(pgTenantStoragesOptions(storages));
};

/** The same, as options. `defaultId`: the storage whose entry has `default`. */
export const pgTenantStoragesOptions = (
    storages: Record<string, StartedPglite>,
    defaultId?: string
): CreateAwsPgTenantStoragesOptions => {
    const entries = Object.entries(storages).map(([id, pglite]) => ({
        id,
        label: `Storage ${id}`,
        type: "postgres",
        ...(id === defaultId && { default: true }),
        connection: pglite.connection
    }));
    return {
        env: { WEBINY_TENANT_STORAGES: JSON.stringify(entries) },
        connect: entry => storages[entry.id].createKnex(),
        connectSetup: entry => storages[entry.id].createKnex()
    };
};

/** Gets a model, creating it (and its group) first if the scope's storage has none. */
const ensureModel = async (scope: TenantScope.Interface, modelId: string) => {
    const existing = await scope.resolve(GetModelUseCase).execute(modelId);
    if (existing.isOk()) {
        return existing.value;
    }
    const group = await scope.resolve(CreateGroupUseCase).execute({
        name: `Group ${modelId}`,
        slug: `group-${modelId}`
    });
    if (group.isFail()) {
        throw group.error;
    }
    const apiName = modelId.charAt(0).toUpperCase() + modelId.slice(1);
    const model = await scope.resolve(CreateModelUseCase).execute({
        name: apiName,
        modelId,
        singularApiName: apiName,
        pluralApiName: `${apiName}s`,
        group: group.value.id,
        fields: [
            {
                id: "title",
                fieldId: "title",
                storageId: "text@title",
                type: "text",
                label: "Title",
                renderer: { name: "text-input" }
            }
        ],
        layout: [["title"]],
        titleFieldId: "title"
    } as never);
    if (model.isFail()) {
        throw model.error;
    }
    return model.value;
};

/**
 * A GraphQL API, in every tenant scope, to create a tenant on a storage, write a tenant's data in
 * its own scope (CMS entries, key-value data, an audit log) and see the scope's storage.
 */
export const storageProbe = createRegisterExtensionPlugin(({ container }) => {
    class ProbeSchema implements GraphQLSchemaFactory.Interface {
        public getSchemaKey = staticSchemaKey("tests/awsStorageProbe");

        async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
            builder.addTypeDefs(/* GraphQL */ `
                extend type Mutation {
                    createStorageTenant(id: String!, storage: String): Boolean!
                    writeTenantData(titles: [String!]!): [String!]!
                }
                extend type Query {
                    probeScope: JSON
                }
            `);

            builder.addResolver({
                path: "Mutation.createStorageTenant",
                dependencies: [CreateTenantUseCase, InstallTenantUseCase],
                resolver: (
                    createTenant: CreateTenantUseCase.Interface,
                    installTenant: InstallTenantUseCase.Interface
                ) => {
                    return async ({ args }: { args: { id: string; storage?: string } }) => {
                        const created = await createTenant.execute({
                            id: args.id,
                            name: `Tenant ${args.id}`,
                            description: "",
                            tags: [],
                            parent: "root",
                            settings: args.storage ? { storage: args.storage } : undefined
                        });
                        if (created.isFail()) {
                            throw created.error;
                        }
                        const installed = await installTenant.execute({
                            tenant: created.value,
                            installationInput: []
                        });
                        if (installed.isFail()) {
                            throw installed.error;
                        }
                        return true;
                    };
                }
            });

            builder.addResolver({
                path: "Mutation.writeTenantData",
                dependencies: [TenantScope],
                resolver: (scope: TenantScope.Interface) => {
                    return async ({ args }: { args: { titles: string[] } }) => {
                        return scope.resolve(IdentityContext).withoutAuthorization(async () => {
                            const tenant = scope.tenant.id;
                            const kv = await scope
                                .resolve(KeyValueStore)
                                .set(`probe-${tenant}`, { tenant });
                            if (kv.isFail()) {
                                throw kv.error;
                            }
                            const global = await scope
                                .resolve(GlobalKeyValueStore)
                                .set(`probe-global-${tenant}`, { tenant });
                            if (global.isFail()) {
                                throw global.error;
                            }
                            // Audit logs are licensed: the probe writes one through the storage.
                            const stored = await scope.resolve(AuditLogsStorage).store({
                                data: {
                                    id: `probe-log-${tenant}`,
                                    tenant,
                                    createdBy: { id: "probe", type: "admin", displayName: "Probe" },
                                    createdOn: new Date(),
                                    app: "probe",
                                    action: "create",
                                    message: `probe-log-${tenant}`,
                                    entity: "probe",
                                    entityId: tenant,
                                    tags: [],
                                    expiresAt: new Date(Date.now() + 86_400_000),
                                    content: "{}"
                                }
                            });
                            if (!stored.success) {
                                throw stored.error;
                            }

                            const model = await ensureModel(scope, "note");
                            for (const title of args.titles) {
                                const entry = await scope
                                    .resolve(CreateEntryUseCase)
                                    .execute(model, { values: { title } } as never);
                                if (entry.isFail()) {
                                    throw entry.error;
                                }
                            }
                            const listed = await scope
                                .resolve(ListLatestEntriesUseCase)
                                .execute(model, { limit: 100 });
                            if (listed.isFail()) {
                                throw listed.error;
                            }
                            return listed.value.entries
                                .map(entry => (entry.values as { title: string }).title)
                                .sort();
                        });
                    };
                }
            });

            builder.addResolver({
                path: "Query.probeScope",
                dependencies: [TenantScope],
                resolver: (scope: TenantScope.Interface) => {
                    return async () => ({ tenant: scope.tenant.id, storage: scope.storage });
                }
            });

            return builder;
        }
    }

    container.register(
        GraphQLSchemaFactory.createImplementation({
            implementation: ProbeSchema,
            dependencies: []
        })
    );
});

/** Every row of a table that mentions `text`, as JSON. */
export const pgRowsMentioning = async (knex: Knex, table: string, text: string) => {
    const result = await knex.raw(`SELECT row_to_json(t)::text AS row FROM "${table}" t`);
    return (result.rows as { row: string }[]).map(row => row.row).filter(row => row.includes(text));
};

/** Sends one GraphQL request to `/graphql` through a Lambda handler, as a tenant. */
export const createGraphql = (handler: (event: any) => Promise<any>) => {
    let requestId = 0;
    return async (tenant: string, query: string, variables: Record<string, unknown> = {}) => {
        requestId++;
        const result = await handler({
            httpMethod: "POST",
            path: "/graphql",
            headers: { "content-type": "application/json", "x-tenant": tenant },
            requestContext: { requestId: `tenant-storages-${requestId}` },
            body: JSON.stringify({ query, variables }),
            isBase64Encoded: false
        });
        const body = JSON.parse(String(result.body));
        if (body.errors) {
            throw new Error(JSON.stringify(body.errors));
        }
        return body.data;
    };
};

export const INSTALL = /* GraphQL */ `
    mutation Install($installationInput: JSON!) {
        system {
            installSystem(installationInput: $installationInput) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;
