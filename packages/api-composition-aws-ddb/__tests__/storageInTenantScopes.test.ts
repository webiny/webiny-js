import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { ApiCoreStorageOperationsFactory } from "@webiny/api-core";
import { TenancyStorageOperationsFactory } from "@webiny/api-core";
import { createDefaultTenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { GetEntryStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/GetEntryStorageOperation.js";
import { CmsDdbEntryEntity } from "@webiny/api-headless-cms-ddb/abstractions/CmsDdbEntryEntity.js";
import { FlpStorageOperations } from "@webiny/api-aco/features/folder/shared/abstractions.js";
import { AuditLogsStorage } from "@webiny/api-audit-logs/abstractions.js";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { storageConfig } from "~/storageConfig.js";

/**
 * The DynamoDB storage registers its storage features in each tenant scope on the default storage,
 * not in the root: a scope on another storage must get none of them. The root keeps what the
 * process shares: the client, and the CMS table and entities.
 */
describe("api-composition-aws-ddb — storage in tenant scopes", () => {
    const storageFeatures = [
        ApiCoreStorageOperationsFactory,
        TenancyStorageOperationsFactory,
        GetEntryStorageOperation,
        FlpStorageOperations,
        AuditLogsStorage,
        ConnectionRegistry
    ];

    it("keeps the storage features out of the root, and registers them in a scope on it", async () => {
        const root = new Container();
        const config = storageConfig({ extensions: () => [], documentClient: getDocumentClient() });
        await config.registerRootStorage(root);

        for (const abstraction of storageFeatures) {
            expect(root.resolveAll(abstraction as never)).toEqual([]);
        }
        expect(root.resolve(DynamoDBClient)).toBeTruthy();
        expect(root.resolve(CmsDdbEntryEntity)).toBeTruthy();

        // What the default storage's backend registers in a tenant scope.
        const scope = root.createChildContainer();
        await createDefaultTenantStorageBackend().registerScope(scope);

        expect(scope.resolveAll(ApiCoreStorageOperationsFactory)).toHaveLength(1);
        expect(scope.resolveAll(TenancyStorageOperationsFactory)).toHaveLength(1);
        // The scope's storage runs on the root's entities: they aren't built again.
        expect(scope.resolve(CmsDdbEntryEntity)).toBe(root.resolve(CmsDdbEntryEntity));
    });
});
