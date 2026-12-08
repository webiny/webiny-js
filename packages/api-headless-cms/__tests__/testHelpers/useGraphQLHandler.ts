import type { Container } from "@webiny/di";
import { getIntrospectionQuery } from "graphql";
import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { HeadlessCmsFeature } from "~/HeadlessCmsFeature.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { PermissionsArg } from "~tests/testHelpers/helpers";
import { createPermissions } from "~tests/testHelpers/helpers";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { TestTenantScopesFeature } from "@webiny/api-core-testing";
import { createTenantScopedChild } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { CmsEndpointAccessDecorator } from "~tests/testHelpers/handlers/CmsEndpointAccessDecorator";
import { defaultIdentity } from "~tests/testHelpers/helpers";
import { processLegacyPlugins } from "~tests/testHelpers/bridgeLegacyPlugins";
import type { CmsExportStructureQueryVariables } from "~tests/testHelpers/graphql/structure";
import type { CmsImportStructureMutationVariables } from "~tests/testHelpers/graphql/structure";
import type { CmsValidateStructureMutationResponse } from "~tests/testHelpers/graphql/structure";
import type { CmsValidateStructureMutationVariables } from "~tests/testHelpers/graphql/structure";
import { CMS_EXPORT_STRUCTURE_QUERY } from "~tests/testHelpers/graphql/structure";
import { CMS_IMPORT_STRUCTURE_MUTATION } from "~tests/testHelpers/graphql/structure";
import { CMS_VALIDATE_STRUCTURE_MUTATION } from "~tests/testHelpers/graphql/structure";
import type { ContentModelGroupsMutationVariables } from "./graphql/contentModelGroup";
import { CREATE_CONTENT_MODEL_GROUP_MUTATION } from "./graphql/contentModelGroup";
import { DELETE_CONTENT_MODEL_GROUP_MUTATION } from "./graphql/contentModelGroup";
import { GET_CONTENT_MODEL_GROUP_QUERY } from "./graphql/contentModelGroup";
import { LIST_CONTENT_MODEL_GROUP_QUERY } from "./graphql/contentModelGroup";
import { UPDATE_CONTENT_MODEL_GROUP_MUTATION } from "./graphql/contentModelGroup";
import type { CreateContentModelFromMutationVariables } from "./graphql/contentModel";
import type { CreateContentModelMutationResponse } from "./graphql/contentModel";
import type { CreateContentModelMutationVariables } from "./graphql/contentModel";
import { CREATE_CONTENT_MODEL_FROM_MUTATION } from "./graphql/contentModel";
import { CREATE_CONTENT_MODEL_MUTATION } from "./graphql/contentModel";
import { DELETE_CONTENT_MODEL_MUTATION } from "./graphql/contentModel";
import { GET_CONTENT_MODEL_QUERY } from "./graphql/contentModel";
import { LIST_CONTENT_MODELS_QUERY } from "./graphql/contentModel";
import { UPDATE_CONTENT_MODEL_MUTATION } from "./graphql/contentModel";
import { INSTALL_MUTATION } from "./graphql/settings";
import { IS_INSTALLED_QUERY } from "./graphql/settings";
import type { SearchContentEntriesVariables } from "./graphql/contentEntry";
import { GET_CONTENT_ENTRIES_QUERY } from "./graphql/contentEntry";
import { GET_CONTENT_ENTRY_QUERY } from "./graphql/contentEntry";
import { GET_LATEST_CONTENT_ENTRIES_QUERY } from "./graphql/contentEntry";
import { GET_LATEST_CONTENT_ENTRY_QUERY } from "./graphql/contentEntry";
import { GET_PUBLISHED_CONTENT_ENTRIES_QUERY } from "./graphql/contentEntry";
import { GET_PUBLISHED_CONTENT_ENTRY_QUERY } from "./graphql/contentEntry";
import { SEARCH_CONTENT_ENTRIES_QUERY } from "./graphql/contentEntry";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export interface GraphQLHandlerParams {
    permissions?: PermissionsArg[];
    identity?: IdentityData;
    path?: string;
    plugins?: any[];
    topPlugins?: any[];
    bottomPlugins?: any[];
    /**
     * Runs after the CMS has registered its services in the request container, for tests that need
     * to configure one of them (plugins run before the CMS registers).
     */
    afterSetup?: (container: Container) => void;
}

export interface InvokeParams {
    httpMethod?: "POST" | "GET" | "OPTIONS";
    body?: {
        query: string;
        variables?: Record<string, any>;
    };
    headers?: Record<string, string>;
}

export interface IBaseGraphQLResponse<T = any> {
    data: T;
    errors?: Error[];
}

function extractCmsType(path?: string): ApiEndpoint {
    if (!path) {
        return "manage";
    }
    const segment = path.split("/")[0].toLowerCase();
    if (segment === "read") {
        return "read";
    }
    if (segment === "preview") {
        return "preview";
    }
    return "manage";
}

export const useGraphQLHandler = (params: GraphQLHandlerParams = {}) => {
    const { identity = defaultIdentity, permissions } = params;
    const allPlugins = [
        ...(params.topPlugins ?? []),
        ...(params.plugins ?? []),
        ...(params.bottomPlugins ?? [])
    ];

    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");
    const cmsType = extractCmsType(params.path);
    const resolvedPermissions = createPermissions(permissions);

    const capturedCtx: { value?: Record<string, any> } = {};
    let capturedThisRequest = false;

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, identity);
            container.registerInstance(TestPermissions, { list: resolvedPermissions });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            // Decorator order (last = outermost = runs first):
            // AuthTrigger → CmsEndpointAccess → HttpRouterHandler, in the request's tenant scope
            container.registerDecorator(CmsEndpointAccessDecorator);
            container.registerDecorator(AuthTriggerHandler);
            // Each request runs in the scope of its `x-tenant` header's tenant, as in the API.
            TestTenantScopesFeature.register(container);
        },
        child: createTenantScopedChild({
            request: async container => {
                await WcpLicenseLoader.load(createTestWcpLicense());
                registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
                container.registerInstance(Logger, new NullLogger());
                capturedThisRequest = false;
            },
            scope: async container => {
                const wcpLicense = WcpLicenseLoader.getCached();
                ApiCoreFeature.register(container, { wcpLicense, tenantScope: true });

                // Process legacy RegisterExtensionPlugins to register StorageOperationsFactory
                await processLegacyPlugins(container, cmsStorage.plugins);

                // Separate plugins:
                // - Arrow functions (no prototype) → container setup callbacks, call immediately
                // - Everything else → extra plugins (CmsGraphQLSchemaPlugin, ContextPlugin, etc.)
                const extraCmsPlugins: any[] = [];

                // Collect plain Plugin objects from cmsStorage.plugins (e.g. sorting plugins)
                for (const p of [cmsStorage.plugins].flat(Infinity as 1)) {
                    if (p && typeof (p as any).apply !== "function" && typeof p !== "function") {
                        extraCmsPlugins.push(p);
                    }
                }

                for (const plugin of allPlugins) {
                    if (typeof plugin === "function" && !plugin.prototype) {
                        await (plugin as (container: any) => void)(container);
                    } else {
                        extraCmsPlugins.push(...[plugin].flat());
                    }
                }

                HeadlessCmsFeature.register(container, {
                    type: cmsType,
                    extraPlugins: extraCmsPlugins
                });
                params.afterSetup?.(container);
                // The request's own tenant scope: the first one the request builds.
                if (!capturedThisRequest) {
                    capturedCtx.value = { container };
                    capturedThisRequest = true;
                }
                GraphQLEngineFeature.register(container);
            }
        })
    });

    const invoke = async <T = any>({
        httpMethod = "POST",
        body,
        headers = {}
    }: InvokeParams = {}): Promise<[IBaseGraphQLResponse<T>, any]> => {
        const response = await handler({
            method: httpMethod,
            path: `/cms/${cmsType}`,
            headers: {
                "x-tenant": "root",
                "content-type": "application/json",
                ...headers
            },
            body
        });
        if (response.statusCode !== 200) {
        }
        return [response.body, response];
    };

    return {
        handler,
        invoke,
        tenant: { id: "root", name: "Root", parent: null },
        identity,
        storageOperations: cmsStorage.storageOperations,
        getContext: () => capturedCtx.value as any,
        async introspect() {
            return invoke({ body: { query: getIntrospectionQuery() } });
        },
        // settings
        async isInstalledQuery({ headers = {} } = {}) {
            return invoke({ body: { query: IS_INSTALLED_QUERY }, headers });
        },
        async installMutation() {
            return invoke({ body: { query: INSTALL_MUTATION } });
        },
        // export / import
        async exportStructureQuery(variables?: CmsExportStructureQueryVariables) {
            return invoke({ body: { query: CMS_EXPORT_STRUCTURE_QUERY, variables } });
        },
        async importCmsStructureMutation(variables: CmsImportStructureMutationVariables) {
            return invoke({ body: { query: CMS_IMPORT_STRUCTURE_MUTATION, variables } });
        },
        async validateCmsStructureMutation(variables: CmsValidateStructureMutationVariables) {
            return invoke<CmsValidateStructureMutationResponse>({
                body: { query: CMS_VALIDATE_STRUCTURE_MUTATION, variables }
            });
        },
        // content model group
        async createContentModelGroupMutation(variables: ContentModelGroupsMutationVariables) {
            return invoke({ body: { query: CREATE_CONTENT_MODEL_GROUP_MUTATION, variables } });
        },
        async getContentModelGroupQuery(variables: Record<string, any>) {
            return invoke({ body: { query: GET_CONTENT_MODEL_GROUP_QUERY, variables } });
        },
        async updateContentModelGroupMutation(variables: Record<string, any>) {
            return invoke({ body: { query: UPDATE_CONTENT_MODEL_GROUP_MUTATION, variables } });
        },
        async deleteContentModelGroupMutation(variables: Record<string, any>) {
            return invoke({ body: { query: DELETE_CONTENT_MODEL_GROUP_MUTATION, variables } });
        },
        async listContentModelGroupsQuery() {
            return invoke({ body: { query: LIST_CONTENT_MODEL_GROUP_QUERY } });
        },
        // content models definitions
        async getContentModelQuery(variables: Record<string, any>) {
            return invoke({ body: { query: GET_CONTENT_MODEL_QUERY, variables } });
        },
        async listContentModelsQuery(variables: Record<string, any> = {}) {
            return invoke({ body: { query: LIST_CONTENT_MODELS_QUERY, variables } });
        },
        async createContentModelMutation(variables: CreateContentModelMutationVariables) {
            return invoke<CreateContentModelMutationResponse>({
                body: { query: CREATE_CONTENT_MODEL_MUTATION, variables }
            });
        },
        async createContentModelFromMutation(variables: CreateContentModelFromMutationVariables) {
            return invoke({ body: { query: CREATE_CONTENT_MODEL_FROM_MUTATION, variables } });
        },
        async updateContentModelMutation(variables: Record<string, any>) {
            return invoke({ body: { query: UPDATE_CONTENT_MODEL_MUTATION, variables } });
        },
        async deleteContentModelMutation(variables: Record<string, any>) {
            return invoke({ body: { query: DELETE_CONTENT_MODEL_MUTATION, variables } });
        },
        async getContentEntry(variables: Record<string, any>) {
            return invoke({ body: { query: GET_CONTENT_ENTRY_QUERY, variables } });
        },
        async getLatestContentEntry(variables: Record<string, any>) {
            return invoke({ body: { query: GET_LATEST_CONTENT_ENTRY_QUERY, variables } });
        },
        async getPublishedContentEntry(variables: Record<string, any>) {
            return invoke({ body: { query: GET_PUBLISHED_CONTENT_ENTRY_QUERY, variables } });
        },
        async getContentEntries(variables: Record<string, any>) {
            return invoke({ body: { query: GET_CONTENT_ENTRIES_QUERY, variables } });
        },
        async getLatestContentEntries(variables: Record<string, any>) {
            return invoke({ body: { query: GET_LATEST_CONTENT_ENTRIES_QUERY, variables } });
        },
        async getPublishedContentEntries(variables: Record<string, any>) {
            return invoke({ body: { query: GET_PUBLISHED_CONTENT_ENTRIES_QUERY, variables } });
        },
        async searchContentEntries(variables: SearchContentEntriesVariables) {
            return invoke({ body: { query: SEARCH_CONTENT_ENTRIES_QUERY, variables } });
        }
    };
};
