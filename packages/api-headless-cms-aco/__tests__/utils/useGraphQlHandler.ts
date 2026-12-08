import { getIntrospectionQuery } from "graphql";
import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { AcoFeature } from "@webiny/api-aco";
import { AcoHcmsFeature } from "~/AcoHcmsFeature.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { until } from "@webiny/api/testing/until.js";
import type { ApiCoreStorageOperations } from "@webiny/api-core/types/core.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Plugin } from "@webiny/plugins/types";
import type { PluginCollection } from "@webiny/plugins/types";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types";
import type { CmsModel } from "@webiny/api-headless-cms/types";
import { CREATE_CONTENT_MODEL } from "~tests/graphql/cms.gql";
import { CREATE_CONTENT_MODEL_GROUP } from "~tests/graphql/cms.gql";
import { CREATE_ENTRY } from "~tests/graphql/cms.gql";
import { DELETE_ENTRY } from "~tests/graphql/cms.gql";
import { GET_ENTRY } from "~tests/graphql/cms.gql";
import { RESTORE_ENTRY } from "~tests/graphql/cms.gql";
import { CREATE_FOLDER } from "~tests/graphql/folder.gql";
import { DELETE_FOLDER } from "~tests/graphql/folder.gql";
import { GET_FOLDER } from "~tests/graphql/folder.gql";
import { UPDATE_FOLDER } from "~tests/graphql/folder.gql";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { RootTenantInitializer } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { processLegacyPlugins } from "./bridgeLegacyPlugins";
import { WebsocketsSendToIdentityUseCase } from "@webiny/api-core/features/websockets/index.js";
import { Result } from "@webiny/feature/api";
import { InlineTaskServiceFeature } from "@webiny/api-core-testing";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export interface UseGQLHandlerParams {
    permissions?: SecurityPermission[];
    identity?: IdentityData;
    plugins?: Plugin | Plugin[] | Plugin[][] | PluginCollection;
    storageOperationPlugins?: any[];
    testProjectLicense?: DecryptedWcpProjectLicense;
}

interface InvokeParams {
    httpMethod?: "POST";
    body: {
        query: string;
        variables?: Record<string, any>;
    };
    headers?: Record<string, string>;
}

const defaultIdentity: IdentityData = {
    id: "12345678",
    type: "admin",
    displayName: "John Doe"
};

export const useGraphQlHandler = (params: UseGQLHandlerParams = {}) => {
    const { permissions, identity, plugins = [] } = params;

    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const apiAcoStorage = getStorageOps<ApiCoreStorageOperations>("aco");
    const cmsStorage = getStorageOps("cms");

    const resolvedIdentity = identity ?? defaultIdentity;
    const resolvedPermissions = permissions ?? ([{ name: "*" }] as SecurityPermission[]);

    const allPlugins = ([plugins] as any[]).flat(Infinity as 1).filter(Boolean);
    // DI-native plugins are plain `container => {}` functions; call them after features (below).
    // Everything else (static CMS plugins) is forwarded to HeadlessCmsFeature.extraPlugins.
    const isFn = (p: any) => typeof p === "function" && !p.prototype;
    const fnPlugins = allPlugins.filter(isFn);
    const extraCmsPlugins = allPlugins.filter(p => !isFn(p));

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, resolvedIdentity);
            container.registerInstance(TestPermissions, { list: resolvedPermissions });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            container.registerDecorator(RootTenantInitializer);
        },
        child: async container => {
            const wcpLicense = await WcpLicenseLoader.load(
                params.testProjectLicense ?? createTestWcpLicense()
            );
            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            const logger = new NullLogger();
            container.registerInstance(Logger, logger);
            ApiCoreFeature.register(container, { wcpLicense });
            processLegacyPlugins(container, apiAcoStorage.plugins);
            processLegacyPlugins(container, cmsStorage.plugins);
            HeadlessCmsFeature.register(container, {
                type: "manage",
                extraPlugins: extraCmsPlugins
            });
            AcoFeature.register(container);
            // No socket server in tests; messages to open admin tabs go nowhere.
            container.registerInstance(WebsocketsSendToIdentityUseCase, {
                execute: async () => Result.ok()
            });
            // Tasks run inside trigger(), so a test sees their effects when the call returns.
            InlineTaskServiceFeature.register(container);
            AcoHcmsFeature.register(container);
            // DI-native function plugins run after the package's features so they can override
            // defaults (last-wins), mirroring the legacy ContextPlugin timing.
            for (const plugin of fnPlugins) {
                (plugin as (c: any) => void)(container);
            }
            GraphQLEngineFeature.register(container);
        }
    });

    const request = async (
        path: string,
        { httpMethod = "POST", body, headers = {} }: InvokeParams
    ) => {
        const response = await handler({
            method: httpMethod,
            path,
            headers: {
                ["x-tenant"]: "root",
                ["content-type"]: "application/json",
                ...headers
            },
            body
        });
        return [response.body, response];
    };

    const invoke = (params: InvokeParams) => request("/graphql", params);
    // Content models and entries are part of the CMS schema, which is served on /cms/manage.
    const invokeCms = (params: InvokeParams) => request("/cms/manage", params);

    const aco = {
        async createFolder(variables = {}, fields: string[] = []) {
            return invoke({ body: { query: CREATE_FOLDER(fields), variables } });
        },
        async updateFolder(variables = {}, fields: string[] = []) {
            return invoke({ body: { query: UPDATE_FOLDER(fields), variables } });
        },
        async deleteFolder(variables = {}) {
            return invoke({ body: { query: DELETE_FOLDER, variables } });
        },
        async getFolder(variables = {}, fields: string[] = []) {
            return invoke({ body: { query: GET_FOLDER(fields), variables } });
        }
    };

    const cms = {
        async createContentModel(variables: Record<string, any>) {
            return invokeCms({ body: { query: CREATE_CONTENT_MODEL, variables } });
        },
        async createContentModelGroup(variables: Record<string, any>) {
            return invokeCms({ body: { query: CREATE_CONTENT_MODEL_GROUP, variables } });
        },
        async createTestModelGroup() {
            return cms
                .createContentModelGroup({
                    data: {
                        name: "Group",
                        slug: "group",
                        icon: "ico/ico",
                        description: "description"
                    }
                })
                .then(([response]) => {
                    return response.data.createContentModelGroup.data;
                });
        },
        async createBasicModel(variables: Record<string, any>) {
            return cms
                .createContentModel({
                    data: {
                        modelId: "basicTestModel",
                        group: variables.modelGroup,
                        defaultFields: true,
                        name: "BasicTestModel",
                        singularApiName: "BasicTestModel",
                        pluralApiName: "BasicTestModels"
                    }
                })
                .then(([response]) => {
                    return response.data.createContentModel.data as CmsModel;
                });
        },
        async createEntry(model: CmsModel, variables: Record<string, any>) {
            return invokeCms({ body: { query: CREATE_ENTRY(model), variables } });
        },
        async deleteEntry(model: CmsModel, variables: Record<string, any>) {
            return invokeCms({ body: { query: DELETE_ENTRY(model), variables } });
        },
        async restoreEntry(model: CmsModel, variables: Record<string, any>) {
            return invokeCms({ body: { query: RESTORE_ENTRY(model), variables } });
        },
        async getEntry(model: CmsModel, variables: Record<string, any>) {
            return invokeCms({ body: { query: GET_ENTRY(model), variables } });
        }
    };

    return {
        until,
        params,
        handler,
        invoke,
        aco,
        cms,
        async introspect() {
            return invoke({
                body: {
                    query: getIntrospectionQuery()
                }
            });
        }
    };
};
