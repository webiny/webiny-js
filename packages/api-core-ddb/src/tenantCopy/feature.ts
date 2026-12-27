import { createFeature } from "@webiny/feature/api";
import { CoreDataReadersFeature } from "@webiny/api-core/features/tenancy/CoreDataReaders/index.js";
import { CorePartitions } from "./CorePartitions.js";
import { DdbKeyValuesReader } from "./DdbKeyValuesReader.js";
import { DdbUnrecognisedRecordsFinder } from "./DdbUnrecognisedRecordsFinder.js";

/* Tenants can move away from DynamoDB, not to it. */
export const DdbCoreTenantCopyFeature = createFeature({
    name: "ApiCoreDdb/TenantCopy",
    register(container) {
        CoreDataReadersFeature.register(container);
        container.register(DdbKeyValuesReader);
        container.register(CorePartitions);
        container.register(DdbUnrecognisedRecordsFinder);
    }
});
