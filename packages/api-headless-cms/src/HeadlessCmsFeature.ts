import { createFeature } from "@webiny/feature/api";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/abstractions.js";
import { HeadlessCmsEndpointConfig } from "./HeadlessCmsEndpointConfig.js";
import { createCmsRoute } from "./createCmsRoute.js";
import { checkEndpointAccess } from "~/graphql/checkEndpointAccess.js";
import { ModelAccessGuard } from "~/features/contentModel/ModelAccessGuard/index.js";
import { createRequestBody } from "@webiny/api-graphql";
import { processRequestBody } from "@webiny/api-graphql";
import { BenchmarkAbstraction } from "@webiny/api";
import { Benchmark } from "@webiny/api/Benchmark.js";
import { PluginsContainer } from "@webiny/plugins";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { GraphQLFeature } from "~/features/graphql/index.js";
import { ValidationFeature } from "~/features/validation/index.js";
import { StorageFeature } from "~/features/storage/index.js";
import { CmsInstallerFeature } from "~/features/installer/feature.js";
import { ContentEntriesFeature } from "~/features/contentEntry/ContentEntriesFeature.js";
import { ContentModelFeature } from "~/features/contentModel/ContentModelFeature.js";
import { CmsAiToolsFeature } from "~/features/ai/index.js";
import { ContentModelGroupFeature } from "~/features/contentModelGroup/ContentModelGroupFeature.js";
import { ModelBuilderFeature } from "~/features/modelBuilder/index.js";
import { CmsWhereMapperFeature } from "~/features/whereMapper/feature.js";
import { CmsSortMapperFeature } from "~/features/sortMapper/feature.js";
import { CmsWebhooksFeature } from "~/features/webhooks/feature.js";
import { ModelStorageSyncFeature } from "~/features/modelStorageSync/index.js";
import type { ApiEndpoint } from "~/types/index.js";
import type { CmsContext } from "~/types/index.js";
import { CmsBaseErrorTypeFactory } from "~/graphql/schema/cms/CmsBaseErrorTypeFactory.js";
import { CmsSchemaExecutor } from "~/graphql/CmsSchemaExecutor.js";
import { CmsResponseTypeDefsImpl } from "~/graphql/schema/cms/typeDefs/index.js";
import { CmsQueryTypeDefsImpl } from "~/graphql/schema/cms/typeDefs/index.js";
import { CmsMutationTypeDefsImpl } from "~/graphql/schema/cms/typeDefs/index.js";
import { QueryCmsResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { MutationCmsResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { GetModelResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { GetEntryResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { ListEntriesResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { CreateEntryResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { UpdateEntryRevisionResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { DeleteEntryRevisionResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { PublishEntryRevisionResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
import { UnpublishEntryRevisionResolverImpl } from "~/graphql/schema/cms/resolvers/index.js";
// Facade wiring (moved here from HeadlessCmsInitializer so the facade can be a lazy DI factory).
import { AccessControl } from "~/crud/AccessControl/AccessControl.js";
import type { ICmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import { CmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import { CmsGroupPlugin } from "~/plugins/index.js";
import { CmsModelPlugin } from "~/plugins/index.js";
import { StorageOperationsCmsModelPlugin } from "~/plugins/index.js";
import { createCmsModelFieldConvertersAttachFactory } from "~/utils/converters/valueKeyStorageConverter.js";
import { registerFieldConverters } from "~/fieldConverters/abstractions.js";
import { CmsModelPluginInstance } from "~/features/contentModel/shared/abstractions.js";
import { CmsGroupPluginInstance } from "~/features/contentModelGroup/shared/abstractions.js";
import { createExportCrud } from "~/export/index.js";
import { createImportCrud } from "~/export/crud/importing.js";
import { getSchema } from "~/graphql/getSchema.js";
import { createBaseSchemaPlugins } from "~/graphql/schema/baseSchema.js";
import { exportPlugin } from "~/export/graphql/index.js";
import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { CmsGraphQLSchemaFactory } from "~/graphql/CmsGraphQLSchemaFactory.js";
import { CmsExport } from "~/export/abstractions.js";
import { CmsImport } from "~/export/abstractions.js";
import { ListGroupsUseCase } from "~/features/contentModelGroup/ListGroups/index.js";
import { RevisionIdScalar } from "~/graphql/scalars/RevisionId.js";
import { AccessControl as AccessControlAbstraction } from "~/features/shared/abstractions.js";
import { CmsContext as CmsContextAbstraction } from "~/features/shared/abstractions.js";
import { CmsStorageModelProvider } from "~/features/shared/abstractions.js";

import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { EntryToStorageTransform } from "~/legacy/abstractions.js";
import { PluginsContainer as PluginsContainerAbstraction } from "~/legacy/abstractions.js";
import { SearchableFieldsProvider } from "~/legacy/abstractions.js";
import { entryFromStorageTransform } from "~/utils/entryStorage.js";
import { entryToStorageTransform } from "~/utils/entryStorage.js";
import { getSearchableFields } from "~/crud/contentEntry/searchableFields.js";

export interface HeadlessCmsConfig {
    type: ApiEndpoint;
    /** Extra plugins (e.g. CmsGraphQLSchemaPlugin) to register in ctx.plugins at runtime. */
    extraPlugins?: any[];
}

export const HeadlessCmsFeature = createFeature<HeadlessCmsConfig>({
    name: "HeadlessCms",
    register(container, config) {
        // Pre-register the CMS SDK namespace schema (Query.cms / Mutation.cms) so it is
        // available when GraphQLSchemaComposer is constructed (before context enhancement).
        // All these implementations have zero DI dependencies and are safe to register early.
        container.register(CmsBaseErrorTypeFactory); // CmsError must come first
        container.register(CmsResponseTypeDefsImpl);
        container.register(CmsQueryTypeDefsImpl);
        container.register(CmsMutationTypeDefsImpl);
        container.register(QueryCmsResolverImpl);
        container.register(MutationCmsResolverImpl);
        container.register(GetModelResolverImpl);
        container.register(GetEntryResolverImpl);
        container.register(ListEntriesResolverImpl);
        container.register(CreateEntryResolverImpl);
        container.register(UpdateEntryRevisionResolverImpl);
        container.register(DeleteEntryRevisionResolverImpl);
        container.register(PublishEntryRevisionResolverImpl);
        container.register(UnpublishEntryRevisionResolverImpl);

        container.registerInstance(HeadlessCmsEndpointConfig, {
            type: config.type
        });

        // Register CMS DI features statically so they are available before any enhancers run.
        // All these are pure class registrations (no eager instantiation) so they are safe
        // to register here before any request-time context is available.
        CompressionFeature.register(container);
        GraphQLFeature.register(container);
        ValidationFeature.register(container);
        StorageFeature.register(container);
        CmsInstallerFeature.register(container);
        ContentEntriesFeature.register(container);
        ContentModelFeature.register(container);
        CmsAiToolsFeature.register(container);
        ContentModelGroupFeature.register(container);
        ModelBuilderFeature.register(container);
        CmsWhereMapperFeature.register(container);
        CmsSortMapperFeature.register(container);
        CmsWebhooksFeature.register(container);
        ModelStorageSyncFeature.register(container);

        // ============================================================================
        // Synchronous per-request wiring (moved out of HeadlessCmsInitializer.init).
        // register() runs per request, pre-auth — correct for pure wiring and closures.
        // ============================================================================

        // Field value converters are resolved from the DI container.
        registerFieldConverters(container);

        // PluginsContainer still carries legacy extension plugins (e.g. CmsGraphQLSchemaPlugin)
        // until those remaining consumers are migrated to DI.
        const pluginsContainer = new PluginsContainer([...(config.extraPlugins ?? [])]);
        container.registerInstance(PluginsContainerAbstraction, pluginsContainer);

        // Code-defined model/group plugins are exposed via DI tokens so the
        // Plugin{Models,Groups}Provider can resolve them without the plugins container.
        for (const plugin of pluginsContainer.byType<CmsModelPlugin>(CmsModelPlugin.type)) {
            container.registerInstance(CmsModelPluginInstance, plugin);
        }
        for (const plugin of pluginsContainer.byType<CmsGroupPlugin>(CmsGroupPlugin.type)) {
            container.registerInstance(CmsGroupPluginInstance, plugin);
        }

        // User-provided GraphQL schema extension plugins (added via extraPlugins) are bridged
        // to the CmsGraphQLSchemaFactory DI token so generateSchema includes them.
        const userSchemaPlugins = pluginsContainer.byType<ICmsGraphQLSchemaPlugin>(
            CmsGraphQLSchemaPlugin.type
        );
        if (userSchemaPlugins.length > 0) {
            container.registerInstance(CmsGraphQLSchemaFactory, {
                execute: () => userSchemaPlugins
            });
        }

        // RegisterExtensionPlugins supplied via extraPlugins (test infra) only do DI registration
        // via their apply(). Apply them here at register() time — matching the app's registerExtensions
        // and the storage presets above — so code-defined models are present before per-request model
        // listing runs.
        for (const plugin of config.extraPlugins ?? []) {
            if (plugin && typeof (plugin as any).apply === "function") {
                (plugin as any).apply({ container });
            }
        }

        const benchmark = new Benchmark();
        container.registerInstance(BenchmarkAbstraction, benchmark);

        // The CmsContext "shim": the request-scoped context object the facade builders, transforms
        // and getSchema operate on. They only read `.container` (+ plugins/benchmark), so this is
        // all they need — there is no legacy bag.
        const cmsContext = {
            container,
            plugins: pluginsContainer,
            benchmark
        } as unknown as CmsContext;
        container.registerInstance(CmsContextAbstraction, cmsContext);

        container.registerInstance(CoreGraphQLSchemaFactory, {
            getSchemaKey: staticSchemaKey("api-headless-cms/RevisionId"),
            execute: async builder => {
                builder.addTypeDefs("scalar RevisionId");
                builder.addLegacyResolvers({ RevisionId: RevisionIdScalar });
                return builder;
            }
        });

        container.registerInstance(
            CmsStorageModelProvider,
            new StorageOperationsCmsModelPlugin(
                createCmsModelFieldConvertersAttachFactory(cmsContext)
            )
        );

        // Entry storage operations are registered by each adapter's feature at app-scope.
        // HeadlessCmsFeature no longer manages entry storage registration.

        const identityContext = container.resolve(IdentityContext);
        const tenantContext = container.resolve(TenantContext);
        const getTenant = () => tenantContext.getTenant();

        // AccessControl is identity-dependent; build it lazily and memoise per request container.
        let accessControlInstance: AccessControl | undefined;
        const getAccessControl = (): AccessControl => {
            if (!accessControlInstance) {
                accessControlInstance = new AccessControl({
                    getIdentity: async () => identityContext.getIdentity(),
                    getGroupsPermissions: () =>
                        identityContext.getPermissions("cms.contentModelGroup"),
                    getModelsPermissions: () => identityContext.getPermissions("cms.contentModel"),
                    getEntriesPermissions: () => identityContext.getPermissions("cms.contentEntry"),
                    listAllGroups: async () => {
                        const result = await identityContext.withoutAuthorization(() =>
                            container.resolve(ListGroupsUseCase).execute()
                        );
                        if (result.isFail()) {
                            throw result.error;
                        }
                        return result.value;
                    },
                    // Resolved on each check: guards may be registered after this is built.
                    getModelAccessGuards: () => container.resolveAll(ModelAccessGuard)
                });
            }
            return accessControlInstance;
        };
        container.registerFactory(AccessControlAbstraction, () => getAccessControl());

        container.registerFactory(CmsExport, () => createExportCrud(cmsContext));
        container.registerFactory(CmsImport, () => createImportCrud(cmsContext));

        // Register CmsSchemaExecutor so proxy resolvers can build and execute the CMS sub-schema.
        container.registerInstance(CmsSchemaExecutor, {
            execute: async (schemaType: ApiEndpoint, body: any) => {
                // The proxy (Query.cms / Mutation.cms) must respect the same endpoint permission
                // as the /cms/{type} routes.
                await checkEndpointAccess(container, schemaType);

                /*
                 * Security: the schema is built, cached per type and executed as the requested
                 * endpoint. Without this, a proxy call from another endpoint would build (and cache)
                 * the schema of `schemaType` with the parts of the endpoint the request came in on.
                 */
                const original = container.resolve(HeadlessCmsEndpointConfig);
                container.registerInstance(HeadlessCmsEndpointConfig, { type: schemaType });
                try {
                    const bm = container.resolve(BenchmarkAbstraction);
                    const schema = await bm.measure("headlessCms.graphql.getSchema", () =>
                        identityContext.withoutAuthorization(() =>
                            getSchema({ context: cmsContext, getTenant, type: schemaType })
                        )
                    );
                    const requestBody = await bm.measure(
                        "headlessCms.graphql.createRequestBody",
                        async () => createRequestBody(body)
                    );
                    return await bm.measure("headlessCms.graphql.processRequestBody", () =>
                        processRequestBody(requestBody, schema, cmsContext)
                    );
                } finally {
                    if (original.type !== schemaType) {
                        container.registerInstance(HeadlessCmsEndpointConfig, original);
                    }
                }
            }
        });

        // Register CMS sub-schema factories: base types (CmsError, CmsIdentity, etc.)
        // and, for manage endpoints, the import/export operations.
        container.registerInstance(CmsGraphQLSchemaFactory, {
            execute: () => createBaseSchemaPlugins(cmsContext)
        });
        // Export/import belongs to the manage schema only; the endpoint is known per request.
        container.registerInstance(CmsGraphQLSchemaFactory, {
            execute: () =>
                container.resolve(HeadlessCmsEndpointConfig).type === "manage" ? [exportPlugin] : []
        });

        container.registerInstance(EntryToStorageTransform, (model, entry) => {
            return entryToStorageTransform(cmsContext, model, entry);
        });
        container.registerInstance(EntryFromStorageTransform, (model, entry) => {
            return entryFromStorageTransform(cmsContext, model, entry);
        });
        container.registerInstance(SearchableFieldsProvider, params => {
            return getSearchableFields({
                context: cmsContext,
                fields: params.fields,
                input: []
            });
        });

        // Every endpoint is served; each route runs its request as its own endpoint type.
        container.register(createCmsRoute("manage"));
        container.register(createCmsRoute("read"));
        container.register(createCmsRoute("preview"));
    }
});
