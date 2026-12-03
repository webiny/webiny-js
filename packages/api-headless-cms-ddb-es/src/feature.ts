import { createFeature } from "@webiny/feature/api/index.js";
import { HeadlessCmsDdbEsTablesFeature } from "./tablesFeature.js";
import { HeadlessCmsDdbEsStorageFeature } from "./storageFeature.js";

/**
 * DynamoDB+OpenSearch CMS storage in one container: the tables and entities, and the storage. A
 * composition registers the two apart: the tables and entities once, in the root
 * (`HeadlessCmsDdbEsTablesFeature`), and the storage in each tenant scope on this storage
 * (`HeadlessCmsDdbEsStorageFeature`).
 */
export const HeadlessCmsDdbEsFeature = createFeature({
    name: "cms.storageOperations.openSearch",
    register: container => {
        HeadlessCmsDdbEsTablesFeature.register(container);
        HeadlessCmsDdbEsStorageFeature.register(container);
    }
});
