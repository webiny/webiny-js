import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import { BackgroundTasksFeature } from "~/api/BackgroundTasksFeature.js";
import { processLegacyPlugins } from "./bridgeLegacyPlugins";
import { createMockTaskService } from "~tests/mocks/taskTriggerTransportPlugin";
import { TaskService } from "~/api/domain/TaskService.js";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { TenantFromHeaderInitializer } from "./mocks/TenantFromHeaderInitializer";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { ApiKeyProvider } from "@webiny/api-core/features/security/apiKeys/shared/abstractions.js";
import { createAbortTaskMutation } from "~tests/helpers/graphql/tasks";
import { createDeleteTaskMutation } from "~tests/helpers/graphql/tasks";
import { createGetTaskQuery } from "~tests/helpers/graphql/tasks";
import { createListTasksQuery } from "~tests/helpers/graphql/tasks";
import { createTriggerTaskMutation } from "~tests/helpers/graphql/tasks";
import { type IAbortTaskResponse } from "~tests/helpers/graphql/tasks";
import { type IAbortTaskVariables } from "~tests/helpers/graphql/tasks";
import { type IDeleteTaskResponse } from "~tests/helpers/graphql/tasks";
import { type IDeleteTaskVariables } from "~tests/helpers/graphql/tasks";
import { type IGetTaskResponse } from "~tests/helpers/graphql/tasks";
import { type IGetTaskVariables } from "~tests/helpers/graphql/tasks";
import { type ITriggerTaskResponse } from "~tests/helpers/graphql/tasks";
import { type ITriggerTaskVariables } from "~tests/helpers/graphql/tasks";
import { createListTaskLogsQuery } from "~tests/helpers/graphql/logs";
import { createGetSettingsQuery } from "~tests/helpers/graphql/settings";
import { createUpdateSettingsMutation } from "~tests/helpers/graphql/settings";
import { type IGetSettingsResponse } from "~tests/helpers/graphql/settings";
import { type IUpdateSettingsResponse } from "~tests/helpers/graphql/settings";
import { type IUpdateSettingsVariables } from "~tests/helpers/graphql/settings";
import { createListDefinitionsQuery } from "./graphql/definitions";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export interface InvokeParams {
    httpMethod?: "POST" | "GET" | "OPTIONS";
    body?: {
        query: string;
        variables?: Record<string, any>;
    };
    headers?: Record<string, string>;
}

export interface UseHandlerParams {
    plugins?: any[];
    permissions?: SecurityPermission[];
}

const defaultIdentity: IdentityData = {
    id: "id-12345678",
    type: "admin",
    displayName: "John Doe"
};

const defaultPermissions: SecurityPermission[] = [
    { name: "task.entry", rwd: "rwd" },
    { name: "*" }
];

export const useGraphQLHandler = (params?: UseHandlerParams) => {
    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, defaultIdentity);
            container.registerInstance(TestPermissions, {
                list: params?.permissions ?? defaultPermissions
            });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            container.registerDecorator(TenantFromHeaderInitializer);
        },
        child: async container => {
            const wcpLicense = await WcpLicenseLoader.load(createTestWcpLicense());
            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            const logger = new NullLogger();
            container.registerInstance(Logger, logger);
            ApiCoreFeature.register(container, { wcpLicense });
            processLegacyPlugins(container, cmsStorage.plugins);
            HeadlessCmsFeature.register(container, { type: "manage" });

            BackgroundTasksFeature.register(container);

            container.registerFactory(ApiKeyProvider, () => ({
                async getByToken(token: string) {
                    if (!token || token !== "wat_aToken") {
                        return null;
                    }
                    const apiKey = "a1234567890";
                    return {
                        id: apiKey,
                        name: apiKey,
                        slug: `slug-${apiKey}`,
                        permissions: [],
                        token,
                        createdBy: { id: "test", displayName: "test", type: "admin" },
                        description: "test",
                        createdOn: new Date().toISOString()
                    };
                },
                async getBySlug(_slug: string) {
                    return null;
                }
            }));

            container.registerInstance(TaskService, createMockTaskService());
            // DI-native plugins are plain `container => {}` functions; call them directly.
            for (const plugin of [...(params?.plugins || [])].flat(Infinity as 1).filter(Boolean)) {
                (plugin as (container: any) => void)(container);
            }

            GraphQLEngineFeature.register(container);
        }
    });

    const invoke = async <T = Record<string, any>>({
        httpMethod = "POST",
        body,
        headers = {}
    }: InvokeParams): Promise<T> => {
        const response = await handler({
            method: httpMethod,
            path: "/graphql",
            headers: {
                "x-tenant": "root",
                "content-type": "application/json",
                authorization: "Bearer test-token",
                ...headers
            },
            body
        });
        return response.body as T;
    };

    return {
        invoke,
        listDefinitions: async () => {
            return invoke({ body: { query: createListDefinitionsQuery() } });
        },
        triggerTask: async (variables: ITriggerTaskVariables) => {
            return invoke<ITriggerTaskResponse>({
                body: { query: createTriggerTaskMutation(), variables }
            });
        },
        abortTask: async (variables: IAbortTaskVariables) => {
            return invoke<IAbortTaskResponse>({
                body: { query: createAbortTaskMutation(), variables }
            });
        },
        deleteTask: async (variables: IDeleteTaskVariables) => {
            return invoke<IDeleteTaskResponse>({
                body: { query: createDeleteTaskMutation(), variables }
            });
        },
        getTask: async (variables: IGetTaskVariables) => {
            return invoke<IGetTaskResponse>({
                body: { query: createGetTaskQuery(), variables }
            });
        },
        listTasks: async (variables: Record<string, any> = {}) => {
            return invoke({ body: { query: createListTasksQuery(), variables } });
        },
        listTaskLogsQuery: (variables: Record<string, any> = {}) => {
            return invoke({ body: { query: createListTaskLogsQuery(), variables } });
        },
        getSettings: async () => {
            return invoke<IGetSettingsResponse>({ body: { query: createGetSettingsQuery() } });
        },
        updateSettings: async (variables: IUpdateSettingsVariables) => {
            return invoke<IUpdateSettingsResponse>({
                body: { query: createUpdateSettingsMutation(), variables }
            });
        }
    };
};
