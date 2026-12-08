import type { Abstraction } from "@webiny/di";
import { createDecorator } from "@webiny/di";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { CreateTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { InstallTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { ListTenantsUseCase } from "@webiny/api-core/features/tenancy/ListTenants/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { KnexClient } from "@webiny/api-core-sql";
import { AuditLogsStorage } from "@webiny/api-audit-logs/abstractions.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/abstractions.js";
import { CreateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/CreateModel/abstractions.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { CreateGroupUseCase } from "@webiny/api-headless-cms/features/contentModelGroup/CreateGroup/abstractions.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { ScheduledActionRecoverInputHandler } from "@webiny/api-composition-standalone/scheduler/ScheduledActionRecoverInputHandler.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";

/** Where a scope ran: its tenant, its storage, and the SQL dialect of its connection. */
export interface ScopeRun {
    tenant: string;
    storage: string;
    dialect: string;
}

const describeScope = (scope: TenantScope.Interface): ScopeRun => {
    return {
        tenant: scope.tenant.id,
        storage: scope.storage,
        dialect: scope.resolve(KnexClient).client.client.dialect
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
 * Writes entries of a model in a scope, then lists the model's entries there: the titles of the
 * latest revisions, sorted.
 */
const writeAndListEntries = async (
    scope: TenantScope.Interface,
    modelId: string,
    titles: string[]
): Promise<string[]> => {
    const model = await ensureModel(scope, modelId);
    for (const title of titles) {
        const created = await scope.resolve(CreateEntryUseCase).execute(model, {
            values: { title }
        } as never);
        if (created.isFail()) {
            throw created.error;
        }
    }
    const listed = await scope.resolve(ListLatestEntriesUseCase).execute(model, { limit: 100 });
    if (listed.isFail()) {
        throw listed.error;
    }
    return listed.value.entries.map(entry => (entry.values as { title: string }).title).sort();
};

/** What the probe recorded: each call of a recorded use case, with the scope it ran in. */
export interface ProbeRecords {
    listModels: ScopeRun[];
    /** The scheduler reads its pending actions with it (`ListScheduledActionsUseCase`). */
    listLatestEntries: ScopeRun[];
}

/*
 * Records each `execute()` of a use case, with the scope it runs in. A decorator, so it applies in
 * every scope, whichever storage the scope is on.
 */
const recordCalls = (
    abstraction: Abstraction<{ execute: (...args: any[]) => unknown }>,
    into: ScopeRun[]
) => {
    class Recorder {
        public constructor(scope: TenantScope.Interface, decoratee: object) {
            return new Proxy(decoratee, {
                get: (target, key) => {
                    const value = Reflect.get(target, key);
                    if (key !== "execute" || typeof value !== "function") {
                        return value;
                    }
                    return (...args: unknown[]) => {
                        into.push(describeScope(scope));
                        return value.apply(target, args);
                    };
                }
            });
        }
    }
    return createDecorator({ abstraction, decorator: Recorder, dependencies: [TenantScope] });
};

/**
 * An extension (registered in every tenant scope) with a GraphQL API to create tenants on a storage,
 * write key-value data and an audit log, and see where scopes run, plus decorators that record which scopes the
 * tenant loops (empty trash, scheduler recovery) visit.
 */
export const createStorageProbe = () => {
    const records: ProbeRecords = { listModels: [], listLatestEntries: [] };

    class ProbeSchema implements GraphQLSchemaFactory.Interface {
        public getSchemaKey = staticSchemaKey("tests/storageProbe");

        async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
            builder.addTypeDefs(/* GraphQL */ `
                extend type Mutation {
                    createStorageTenant(id: String!, storage: String, parent: String): Boolean!
                    setProbeValues(key: String!): Boolean!
                    emptyTrashBins: Boolean!
                    entriesOnStorage(
                        storage: String!
                        modelId: String!
                        titles: [String!]!
                        before: String
                    ): [String!]!
                }
                extend type Query {
                    probeScope: JSON
                    eachTenantScope: JSON
                    recoverScheduledActions: JSON
                }
            `);

            builder.addResolver({
                path: "Mutation.createStorageTenant",
                dependencies: [CreateTenantUseCase, InstallTenantUseCase],
                resolver: (
                    createTenant: CreateTenantUseCase.Interface,
                    installTenant: InstallTenantUseCase.Interface
                ) => {
                    return async ({
                        args
                    }: {
                        args: { id: string; storage?: string; parent?: string };
                    }) => {
                        const created = await createTenant.execute({
                            id: args.id,
                            name: `Tenant ${args.id}`,
                            description: "",
                            tags: [],
                            parent: args.parent ?? "root",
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
                path: "Mutation.setProbeValues",
                dependencies: [KeyValueStore, GlobalKeyValueStore, AuditLogsStorage, TenantScope],
                resolver: (
                    keyValueStore: KeyValueStore.Interface,
                    globalKeyValueStore: GlobalKeyValueStore.Interface,
                    auditLogs: AuditLogsStorage.Interface,
                    scope: TenantScope.Interface
                ) => {
                    return async ({ args }: { args: { key: string } }) => {
                        const own = await keyValueStore.set(args.key, { probe: "tenant" });
                        if (own.isFail()) {
                            throw own.error;
                        }
                        const global = await globalKeyValueStore.set(`global-${args.key}`, {
                            probe: "global"
                        });
                        if (global.isFail()) {
                            throw global.error;
                        }
                        /*
                         * Audit logs are licensed: without a license nothing records them, so the
                         * probe writes one through the scope's audit log storage.
                         */
                        const stored = await auditLogs.store({
                            data: {
                                id: `${args.key}-log`,
                                tenant: scope.tenant.id,
                                createdBy: { id: "probe", type: "admin", displayName: "Probe" },
                                createdOn: new Date(),
                                app: "probe",
                                action: "create",
                                message: args.key,
                                entity: "probe",
                                entityId: args.key,
                                tags: [],
                                expiresAt: new Date(Date.now() + 86_400_000),
                                content: "{}"
                            }
                        });
                        if (!stored.success) {
                            throw stored.error;
                        }
                        return true;
                    };
                }
            });

            // As the standalone server's periodic trigger starts it (TriggerEmptyTrashBinsHandler).
            builder.addResolver({
                path: "Mutation.emptyTrashBins",
                dependencies: [TaskService],
                resolver: (taskService: TaskService.Interface) => {
                    return async () => {
                        const result = await taskService.trigger({
                            definition: "hcmsEntriesEmptyTrashBins"
                        });
                        if (result.isFail()) {
                            throw result.error;
                        }
                        return true;
                    };
                }
            });

            /*
             * The current tenant's scope on the given storage (`withTenant(..., { storage })`):
             * writes and lists entries of a model there. With `before`, an entry of that model is
             * written first, so the model's CMS scope gets a different id on this storage.
             */
            builder.addResolver({
                path: "Mutation.entriesOnStorage",
                dependencies: [TenantScope, TenantScopes],
                resolver: (
                    current: TenantScope.Interface,
                    tenantScopes: TenantScopes.Interface
                ) => {
                    return async ({
                        args
                    }: {
                        args: {
                            storage: string;
                            modelId: string;
                            titles: string[];
                            before?: string;
                        };
                    }) => {
                        return tenantScopes.withTenant(
                            current.tenant,
                            scope => {
                                return scope
                                    .resolve(IdentityContext)
                                    .withoutAuthorization(async () => {
                                        if (args.before) {
                                            await writeAndListEntries(scope, args.before, [
                                                "before"
                                            ]);
                                        }
                                        return writeAndListEntries(
                                            scope,
                                            args.modelId,
                                            args.titles
                                        );
                                    });
                            },
                            { storage: args.storage }
                        );
                    };
                }
            });

            builder.addResolver({
                path: "Query.probeScope",
                dependencies: [TenantScope],
                resolver: (scope: TenantScope.Interface) => {
                    return async () => describeScope(scope);
                }
            });

            builder.addResolver({
                path: "Query.eachTenantScope",
                dependencies: [ListTenantsUseCase, TenantScopes],
                resolver: (
                    listTenants: ListTenantsUseCase.Interface,
                    tenantScopes: TenantScopes.Interface
                ) => {
                    return async () => {
                        const tenants = await listTenants.execute();
                        if (tenants.isFail()) {
                            throw tenants.error;
                        }
                        return tenantScopes.withEachTenant(tenants.value, async scope => {
                            return describeScope(scope);
                        });
                    };
                }
            });

            builder.addResolver({
                path: "Query.recoverScheduledActions",
                dependencies: [ScheduledActionRecoverInputHandler],
                resolver: (handler: ScheduledActionRecoverInputHandler.Interface) => {
                    // As the boot step dispatches it: the recovery reads nothing from its input.
                    return async () => {
                        return handler.execute({} as never, async () => {
                            throw new Error("The recovery is the last handler.");
                        });
                    };
                }
            });

            return builder;
        }
    }

    const extension = createRegisterExtensionPlugin(({ container }) => {
        container.register(
            GraphQLSchemaFactory.createImplementation({
                implementation: ProbeSchema,
                dependencies: []
            })
        );
        container.registerDecorator(recordCalls(ListModelsUseCase, records.listModels));
        container.registerDecorator(
            recordCalls(ListLatestEntriesUseCase, records.listLatestEntries)
        );
    });

    return { extension, records };
};
