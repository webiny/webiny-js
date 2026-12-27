import { createFeature } from "@webiny/feature/api/index.js";
import { FilterUtilFeature } from "@webiny/db-dynamodb/feature/FilterUtil/feature.js";
import { FilterRegistriesFeature } from "@webiny/api-headless-cms-storage";
import { CmsDdbEntryEntity } from "~/abstractions/CmsDdbEntryEntity.js";
import { DdbTenantCopyFeature } from "~/features/tenantCopy/feature.js";
import { DdbGroupStorageOpsFeature } from "~/operations/group/feature.js";
import { DdbModelStorageOpsFeature } from "~/operations/model/feature.js";
import { DdbEntryStorageOpsFeature } from "~/operations/entry/feature.js";

/**
 * The DynamoDB CMS storage operations of a tenant scope: the storage operations, the filter
 * registries and the entry DataLoaders. They run on the table and entities the root holds
 * (`HeadlessCmsDdbTablesFeature`). Registered in each scope on the DynamoDB storage, so a scope on
 * another storage gets none of them.
 */
export const HeadlessCmsDdbStorageFeature = createFeature({
    name: "cms.storageOperations.ddb.storage",
    register: container => {
        FilterUtilFeature.register(container);
        FilterRegistriesFeature.register(container);
        DdbGroupStorageOpsFeature.register(container);
        DdbModelStorageOpsFeature.register(container);
        DdbEntryStorageOpsFeature.register(container);

        const entryEntity = container.resolve(CmsDdbEntryEntity);
        DdbTenantCopyFeature.register(container, { entryEntity });
    }
});
