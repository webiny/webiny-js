import { createFeature } from "@webiny/feature/api/index.js";
import { HeadlessCmsDdbTablesFeature } from "./tablesFeature.js";
import { HeadlessCmsDdbStorageFeature } from "./storageFeature.js";

export { HeadlessCmsDdbTablesFeature } from "./tablesFeature.js";
export { HeadlessCmsDdbStorageFeature } from "./storageFeature.js";

/**
 * DynamoDB CMS storage in one container: the table and entities, and the storage operations. A
 * composition registers the two apart: the table and entities once, in the root
 * (`HeadlessCmsDdbTablesFeature`), and the storage operations in each tenant scope on DynamoDB
 * (`HeadlessCmsDdbStorageFeature`). Requires DynamoDBClient to be registered in the container first
 * (via DbFeature).
 */
export const HeadlessCmsDdbFeature = createFeature({
    name: "cms.storageOperations.ddb",
    register: container => {
        HeadlessCmsDdbTablesFeature.register(container);
        HeadlessCmsDdbStorageFeature.register(container);
    }
});
