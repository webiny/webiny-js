import { createRegisterExtensionPlugin } from "@webiny/handler";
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
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { UpdateFolderUseCase } from "@webiny/api-aco/features/folder/UpdateFolder/abstractions.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import { createEntry } from "./cmsContent.js";
import { editCmsContent } from "./cmsContent.js";
import { getModel } from "./cmsContent.js";
import { unwrap } from "./cmsContent.js";
import { writeCmsContent } from "./cmsContent.js";
import { listCms } from "./readCms.js";
import { readCms } from "./readCms.js";

type Action = (scope: TenantScope.Interface, args: any) => Promise<unknown>;

/* They run in the tenant's scope: on `args.storage`, or else where the tenant's record says. */
const tenantActions: Record<string, Action> = {
    write: writeCmsContent,
    edit: editCmsContent,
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
    count: async scope => {
        const writers = scope.resolveAll(TenantDataWriter);
        const counts = writers.map(async writer => [writer.kind.id, await writer.count()]);
        return Object.fromEntries(await Promise.all(counts));
    }
};

const getTenant = async (root: TenantScope.Interface, id: string): Promise<Tenant> => {
    const [tenant] = await root.resolve(TenancyStorageOperations).getTenantsByIds([id]);
    return tenant;
};

const rootActions: Record<string, Action> = {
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
    }
};

class CmsCopyProbeSchema implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("tests/cmsCopyProbe");

    async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
        builder.addTypeDefs(/* GraphQL */ `
            extend type Mutation {
                copyProbe(action: String!, args: JSON!): JSON
            }
        `);

        builder.addResolver({
            path: "Mutation.copyProbe",
            dependencies: [TenantScope, TenantScopes],
            resolver: (root: TenantScope.Interface, tenantScopes: TenantScopes.Interface) => {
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
                            scope => tenantActions[action](scope, args),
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

export const cmsCopyProbe = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        Authorizer.createImplementation({ implementation: FullAccess, dependencies: [] })
    );
    container.register(
        GraphQLSchemaFactory.createImplementation({
            implementation: CmsCopyProbeSchema,
            dependencies: []
        })
    );
});
