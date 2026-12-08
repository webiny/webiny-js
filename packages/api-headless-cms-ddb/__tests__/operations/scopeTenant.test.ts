import { resolve } from "path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/feature/api";
import { DynamoDBCoreFeature } from "@webiny/db-dynamodb";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { setupDynalite } from "@webiny/db-dynamodb/testing/setupDynalite.js";
import { createFixedScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { StorageOperationsCmsModel } from "@webiny/api-headless-cms/types/index.js";
import { CreateModelStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/model/CreateModelStorageOperation.js";
import { ListModelsStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/model/ListModelsStorageOperation.js";
import { GetRevisionByIdStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/GetRevisionByIdStorageOperation.js";
import { HeadlessCmsDdbFeature } from "~/index.js";
import { createModel } from "./helpers/createModel.js";

// This file writes to DynamoDB, so it starts the local DynamoDB the package config describes.
await setupDynalite(resolve(import.meta.dirname, "../../"));

/**
 * Storage operations take their tenant from the tenant scope they were built in, and ignore any
 * tenant a caller passes (a `where.tenant`, `model.tenant`, …).
 */
const createScope = (tenant: string) => {
    const root = new Container();
    DynamoDBCoreFeature.register(root, { documentClient: getDocumentClient() });
    HeadlessCmsDdbFeature.register(root);

    const scope = root.createChildContainer();
    scope.registerInstance(ScopeTenant, createFixedScopeTenant(tenant));
    scope.registerInstance(CmsStorageModelProvider, {
        getModel: model => model as unknown as StorageOperationsCmsModel<any>
    });
    return scope;
};

const createTenantModel = (tenant: string): CmsModel => {
    return {
        ...createModel(),
        modelId: `scopeTenantModel${Math.random().toString(36).slice(2, 10)}`,
        tenant
    };
};

describe("storage operations and the scope's tenant", () => {
    const tenant = `scopeTenant${Math.random().toString(36).slice(2, 10)}`;
    const otherTenant = `${tenant}Other`;

    it("stores a model passed with another tenant under the scope's tenant", async () => {
        const scope = createScope(tenant);
        const model = createTenantModel(otherTenant);

        await scope.resolve(CreateModelStorageOperation).execute({ model });

        const models = await scope.resolve(ListModelsStorageOperation).execute({
            where: { tenant: otherTenant }
        });
        expect(models.map(m => [m.tenant, m.modelId])).toEqual([[tenant, model.modelId]]);

        const otherScopeModels = await createScope(otherTenant)
            .resolve(ListModelsStorageOperation)
            .execute({ where: { tenant: otherTenant } });
        expect(otherScopeModels).toEqual([]);
    });

    it("reads with the scope's tenant when given another tenant's model", async () => {
        const scope = createScope(tenant);
        const model = createTenantModel(otherTenant);

        await expect(
            scope
                .resolve(GetRevisionByIdStorageOperation)
                .execute(model, { id: "nonExistingEntry#0001" })
        ).resolves.toBeNull();
    });
});
