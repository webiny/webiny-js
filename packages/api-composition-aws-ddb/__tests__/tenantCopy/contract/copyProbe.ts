import { createRegisterExtensionPlugin } from "@webiny/handler";
import { createAbstraction } from "@webiny/feature/api";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { CreateTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { InstallTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/index.js";
import { TenancyStorageOperations } from "@webiny/api-core/features/tenancy/shared/storageOperations.js";
import { TenantDataCounts } from "@webiny/api-core/domain/tenancy/TenantDataCounts.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { TenantCatchUp } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyLedger } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { UpdateFolderUseCase } from "@webiny/api-aco/features/folder/UpdateFolder/abstractions.js";
import { CreateEntryRevisionFromUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/abstractions.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/abstractions.js";
import { catchUpActions } from "./catchUpContent.js";
import { createEntry } from "./cmsContent.js";
import { editCmsContent } from "./cmsContent.js";
import { getModel } from "./cmsContent.js";
import { unwrap } from "./cmsContent.js";
import { writeCmsContent } from "./cmsContent.js";
import { editTenantData } from "./tenantData.js";
import { readTenantData } from "./tenantData.js";
import { storeAuditLog } from "./tenantData.js";
import { storeKeyValue } from "./tenantData.js";
import { storeRecord } from "./tenantData.js";
import { writeTenantData } from "./tenantData.js";
import { listCms } from "./readCms.js";
import { readCms } from "./readCms.js";

const COPY_ID = "copy";

export type CopyProbeAction = (scope: TenantScope.Interface, args: any) => Promise<unknown>;

/* They run in the tenant's scope: on `args.storage`, or else where the tenant's record says. */
const tenantActions: Record<string, CopyProbeAction> = {
    ...catchUpActions,
    write: writeCmsContent,
    edit: editCmsContent,
    writeData: writeTenantData,
    editData: editTenantData,
    readData: readTenantData,
    storeRecord,
    storeKeyValue,
    storeAuditLog,
    read: readCms,
    list: listCms,
    createEntry: async (scope, { id, ...input }) => {
        return createEntry(scope, await getModel(scope, "article"), id, input);
    },
    publish: async (scope, { id }) => {
        const model = await getModel(scope, "article");
        return unwrap(scope.resolve(PublishEntryUseCase).execute(model, id));
    },
    updateFolder: (scope, { id, data }) =>
        unwrap(scope.resolve(UpdateFolderUseCase).execute(id, data)),
    /* Fails unless every record is as the move wrote it. */
    count: async scope => {
        const total = TenantDataCounts.from();
        for (const writer of scope.resolveAll(TenantDataWriter)) {
            let after: string | null = null;
            do {
                const part: TenantDataWriter.VerifyResult = await writer.verify({
                    after,
                    limit: 2
                });
                if (part.differences.length > 0) {
                    throw new Error(part.differences.map(({ message }) => message).join("; "));
                }
                total.add(writer.kind, part.types);
                after = part.next;
            } while (after !== null);
        }
        return total.toData();
    },
    /* What the readers' other reads answer with, next to what a full read does. */
    readInEveryWay: async scope => {
        const now = new Date();
        const ways: Record<string, unknown> = {};
        for (const reader of scope.resolveAll(TenantDataReader)) {
            const { kind } = reader;
            const read = await readAllPages(after => {
                return reader.read({ after, limit: 2, maxBytes: Infinity, now });
            });
            const isLive = (record: TenantDataRecord) => !record.skipped;
            const found = await reader.find({ keys: [...read.map(({ key }) => key), "gone"], now });
            const way: Record<string, unknown> = {
                read: read.map(({ key, data, skipped }) => ({ key, data, skipped })),
                found: found.map(({ key, data, skipped }) => ({ key, data, skipped })),
                liveCursors: read.filter(isLive).map(record => record.cursor)
            };
            if (reader.readForCheck) {
                const checked = await readAllPages(after => reader.readForCheck!({ after, now }));
                way.checkedCursors = checked.filter(isLive).map(record => record.cursor);
                way.checkedData = checked[0]?.data;
            }
            ways[kind.id] = way;
        }
        return ways;
    },
    /* Compares what the readers here answer with to what the copy noted from another storage. */
    compareWithCopy: async (scope, { copyId = COPY_ID }) => {
        const now = new Date();
        const round = await scope.resolve(TenantCopyLedger).startRound(copyId);
        const readers = scope.resolveAll(TenantDataReader);
        for (const writer of scope.resolveAll(TenantDataWriter)) {
            const reader = readers.find(reader => reader.kind.equals(writer.kind))!;
            const records = await readAllPages(after => {
                return reader.read({ after, limit: 50, maxBytes: Infinity, now });
            });
            const rest = { goneKeys: [], absentKeys: [], isLastPass: true, now };
            await writer.catchUp({ copyId, round, records, ...rest });
        }
        return round;
    },
    /* Entries of two revisions: `true` for the ones that have expired. */
    writeExpiringRevisions: async (scope, { entries }) => {
        const article = await getModel(scope, "article");
        const expiresAt = Math.floor(Date.now() / 1000) - 60;
        for (const [id, revisions] of Object.entries<boolean[]>(entries)) {
            await createEntry(scope, article, id);
            const createRevision = scope.resolve(CreateEntryRevisionFromUseCase);
            await unwrap(createRevision.execute(article, `${id}#0001`, {} as never));
            for (const [index, hasExpired] of revisions.entries()) {
                if (hasExpired) {
                    const input = { values: { title: id }, expiresAt } as never;
                    const revision = `${id}#000${index + 1}`;
                    await unwrap(
                        scope.resolve(UpdateEntryUseCase).execute(article, revision, input)
                    );
                }
            }
        }
    }
};

const readAllPages = async (
    readPage: (after: string | null) => Promise<TenantDataReader.Page>
): Promise<TenantDataRecord[]> => {
    const records: TenantDataRecord[] = [];
    let after: string | null = null;
    do {
        const page: TenantDataReader.Page = await readPage(after);
        records.push(...page.records);
        after = page.next;
    } while (after !== null);
    return records;
};

const getTenant = async (root: TenantScope.Interface, id: string): Promise<Tenant> => {
    const [tenant] = await root.resolve(TenancyStorageOperations).getTenantsByIds([id]);
    return tenant;
};

const rootActions: Record<string, CopyProbeAction> = {
    createTenant: async (root, { tenant: id, storage }) => {
        const tenant = await unwrap(
            root.resolve(CreateTenantUseCase).execute({
                id,
                name: id,
                description: "",
                tags: [],
                parent: "root",
                settings: { storage }
            })
        );
        await unwrap(root.resolve(InstallTenantUseCase).execute({ tenant, installationInput: [] }));
        return true;
    },
    /* What the switch will write. */
    setTenant: async (root, { tenant: id, ...changes }) => {
        const tenant = await getTenant(root, id);
        await root.resolve(TenancyStorageOperations).updateTenant({ ...tenant, ...changes });
        return true;
    },
    /* One call of the copier, that ends after `batches` batches. */
    copy: async (root, { tenant: id, source, target, batches, ...params }) => {
        let written = 0;
        const copying = root.resolve(TenantCopier).copy({
            copyId: COPY_ID,
            ...params,
            tenant: await getTenant(root, id),
            source,
            target,
            afterBatch: async () => {
                // As a task that saves its place: it throws outside root's scope.
                root.resolve(TenantContext).getTenant();
                return ++written === batches ? "stop" : "continue";
            }
        });
        return unwrap(copying);
    },
    /*
     * One call of a round, that ends after `batches` batches. Right before the round's change number
     * `editBefore`, someone runs `edit` on the target.
     */
    catchUp: async (root, { tenant: id, target, batches, edit, editBefore, ...params }) => {
        let written = 0;
        let changes = 0;
        const running = root.resolve(TenantCatchUp).runRound({
            copyId: COPY_ID,
            ...params,
            target,
            tenant: await getTenant(root, id),
            beforeChange: async () => {
                if (edit && ++changes === editBefore) {
                    const { action, ...args } = edit;
                    await root
                        .resolve(TenantScopes)
                        .withTenant(
                            await getTenant(root, id),
                            scope => tenantActions[action](scope, args),
                            { storage: target }
                        );
                }
            },
            afterBatch: async () => (++written === batches ? "stop" : "continue")
        });
        return unwrap(running);
    },
    finishCatchUp: async (root, { tenant: id, target, copyId = COPY_ID }) => {
        const tenant = await getTenant(root, id);
        await unwrap(root.resolve(TenantCatchUp).finish({ tenant, target, copyId }));
        return true;
    }
};

/* What only one storage's tests need, next to the actions above. In the tenant's scope. */
const CopyProbeActions =
    createAbstraction<Record<string, CopyProbeAction>>("Tests/CopyProbeActions");

class CopyProbeSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tests/copyProbe");

    async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
        builder.addTypeDefs(/* GraphQL */ `
            extend type Mutation {
                copyProbe(action: String!, args: JSON!): JSON
            }
        `);

        builder.addResolver({
            path: "Mutation.copyProbe",
            dependencies: [TenantScope, TenantScopes, CopyProbeActions],
            resolver: (
                root: TenantScope.Interface,
                tenantScopes: TenantScopes.Interface,
                moreActions: Record<string, CopyProbeAction>
            ) => {
                return async ({
                    args: { action, args }
                }: {
                    args: { action: string; args: any };
                }) =>
                    root.resolve(IdentityContext).withoutAuthorization(async () => {
                        if (rootActions[action]) {
                            return rootActions[action](root, args);
                        }
                        const tenant = await getTenant(root, args.tenant);
                        const { storage } = args;
                        return tenantScopes.withTenant(
                            tenant,
                            scope => (tenantActions[action] ?? moreActions[action])(scope, args),
                            { storage }
                        );
                    });
            }
        });

        return builder;
    }
}

class FullAccess implements Authorizer.Interface {
    async authorize() {
        return [{ name: "*" }];
    }
}

export const createCopyProbe = (moreActions: Record<string, CopyProbeAction> = {}) => {
    return createRegisterExtensionPlugin(({ container }) => {
        container.registerInstance(CopyProbeActions, moreActions);
        container.register(
            Authorizer.createImplementation({ implementation: FullAccess, dependencies: [] })
        );
        container.register(
            GraphQLSchemaFactory.createImplementation({
                implementation: CopyProbeSchema,
                dependencies: []
            })
        );
    });
};
