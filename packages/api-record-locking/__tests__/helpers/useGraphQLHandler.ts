import { getIntrospectionQuery } from "graphql";
import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { WebsocketsSendToIdentityUseCase } from "@webiny/api-core/features/websockets/index.js";
import { RecordLockingAppFeature } from "~/index";
import { processLegacyPlugins } from "./bridgeLegacyPlugins";
import { createTestModelPlugins } from "./models";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { RootTenantInitializer } from "@webiny/api-core-testing";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { IGetLockedEntryLockRecordGraphQlResponse } from "./graphql/recordLocking";
import type { IGetLockedEntryLockRecordGraphQlVariables } from "./graphql/recordLocking";
import type { IGetLockRecordGraphQlResponse } from "./graphql/recordLocking";
import type { IGetLockRecordGraphQlVariables } from "./graphql/recordLocking";
import type { IIsEntryLockedGraphQlResponse } from "./graphql/recordLocking";
import type { IIsEntryLockedGraphQlVariables } from "./graphql/recordLocking";
import type { IListLockRecordsGraphQlResponse } from "./graphql/recordLocking";
import type { IListLockRecordsGraphQlVariables } from "./graphql/recordLocking";
import type { ILockEntryGraphQlResponse } from "./graphql/recordLocking";
import type { ILockEntryGraphQlVariables } from "./graphql/recordLocking";
import type { IUnlockEntryGraphQlResponse } from "./graphql/recordLocking";
import type { IUnlockEntryGraphQlVariables } from "./graphql/recordLocking";
import type { IUnlockEntryRequestGraphQlResponse } from "./graphql/recordLocking";
import type { IUnlockEntryRequestGraphQlVariables } from "./graphql/recordLocking";
import type { IUpdateEntryLockGraphQlResponse } from "./graphql/recordLocking";
import type { IUpdateEntryLockGraphQlVariables } from "./graphql/recordLocking";
import { GET_LOCK_RECORD_QUERY } from "./graphql/recordLocking";
import { GET_LOCKED_ENTRY_LOCK_RECORD_QUERY } from "./graphql/recordLocking";
import { IS_ENTRY_LOCKED_QUERY } from "./graphql/recordLocking";
import { LIST_LOCK_RECORDS_QUERY } from "./graphql/recordLocking";
import { LOCK_ENTRY_MUTATION } from "./graphql/recordLocking";
import { UNLOCK_ENTRY_MUTATION } from "./graphql/recordLocking";
import { UNLOCK_ENTRY_REQUEST_MUTATION } from "./graphql/recordLocking";
import { UPDATE_ENTRY_LOCK_MUTATION } from "./graphql/recordLocking";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export const defaultIdentity: IdentityData = {
    id: "id-12345678",
    type: "admin",
    displayName: "John Doe"
};

export interface GraphQLHandlerParams {
    permissions?: SecurityPermission[];
    identity?: IdentityData;
}

const noopConnectionRegistry: ConnectionRegistry.Interface = {
    register: async () => ({
        connectionId: "",
        identity: { id: "", displayName: "", type: "" },
        tenant: "",
        connectedOn: "",
        endpoint: ""
    }),
    unregister: async () => {},
    listViaConnections: async () => [],
    listViaIdentity: async () => [],
    listViaTenant: async () => [],
    listAll: async () => [],
    updateLastSeen: async () => {},
    listStale: async () => []
};

export const useGraphQLHandler = (params: GraphQLHandlerParams = {}) => {
    const { identity } = params;

    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");

    const resolvedIdentity = identity ?? defaultIdentity;
    const resolvedPermissions = (params.permissions ?? [{ name: "*" }]) as SecurityPermission[];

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
                createTestWcpLicense({ recordLocking: true })
            );
            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            const logger = new NullLogger();
            container.registerInstance(Logger, logger);
            ApiCoreFeature.register(container, { wcpLicense });
            processLegacyPlugins(container, cmsStorage.plugins);
            HeadlessCmsFeature.register(container, {
                type: "manage",
                extraPlugins: createTestModelPlugins()
            });

            container.registerInstance(ConnectionRegistry, noopConnectionRegistry);
            container.registerInstance(WebsocketsSendToIdentityUseCase, {
                execute: async () => {}
            });

            RecordLockingAppFeature.register(container);
            GraphQLEngineFeature.register(container);
        }
    });

    const invoke = async <T = any>({
        httpMethod = "POST",
        body,
        headers = {}
    }: {
        httpMethod?: "POST" | "GET" | "OPTIONS";
        body?: { query: string; variables?: Record<string, any> };
        headers?: Record<string, string>;
    }): Promise<[T, any]> => {
        const response = await handler({
            method: httpMethod,
            path: "/graphql",
            headers: {
                "x-tenant": "root",
                "content-type": "application/json",
                ...headers
            },
            body
        });
        return [response.body as T, response];
    };

    return {
        identity: resolvedIdentity,
        async introspect() {
            return invoke({ body: { query: getIntrospectionQuery() } });
        },
        async listLockRecordsQuery(variables?: IListLockRecordsGraphQlVariables) {
            return invoke<IListLockRecordsGraphQlResponse>({
                body: { query: LIST_LOCK_RECORDS_QUERY, variables }
            });
        },
        async getLockRecordQuery(variables: IGetLockRecordGraphQlVariables) {
            return invoke<IGetLockRecordGraphQlResponse>({
                body: { query: GET_LOCK_RECORD_QUERY, variables }
            });
        },
        async getLockedEntryLockRecordQuery(variables: IGetLockedEntryLockRecordGraphQlVariables) {
            return invoke<IGetLockedEntryLockRecordGraphQlResponse>({
                body: { query: GET_LOCKED_ENTRY_LOCK_RECORD_QUERY, variables }
            });
        },
        async isEntryLockedQuery(variables: IIsEntryLockedGraphQlVariables) {
            return invoke<IIsEntryLockedGraphQlResponse>({
                body: { query: IS_ENTRY_LOCKED_QUERY, variables }
            });
        },
        async lockEntryMutation(variables: ILockEntryGraphQlVariables) {
            return invoke<ILockEntryGraphQlResponse>({
                body: { query: LOCK_ENTRY_MUTATION, variables }
            });
        },
        async updateEntryLockMutation(variables: IUpdateEntryLockGraphQlVariables) {
            return invoke<IUpdateEntryLockGraphQlResponse>({
                body: { query: UPDATE_ENTRY_LOCK_MUTATION, variables }
            });
        },
        async unlockEntryMutation(variables: IUnlockEntryGraphQlVariables) {
            return invoke<IUnlockEntryGraphQlResponse>({
                body: { query: UNLOCK_ENTRY_MUTATION, variables }
            });
        },
        async unlockEntryRequestMutation(variables: IUnlockEntryRequestGraphQlVariables) {
            return invoke<IUnlockEntryRequestGraphQlResponse>({
                body: { query: UNLOCK_ENTRY_REQUEST_MUTATION, variables }
            });
        }
    };
};
