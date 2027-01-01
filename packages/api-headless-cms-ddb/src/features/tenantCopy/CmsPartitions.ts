import { KnownPartitions } from "@webiny/db-dynamodb";
import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";
import { createPartitionKey as createGroupsPartitionKey } from "~/operations/group/keys.js";
import { createPartitionKey as createModelsPartitionKey } from "~/operations/model/keys.js";

class CmsPartitionsImpl implements KnownPartitions.Interface {
    public has(tenant: string, partitionKey: string): boolean {
        return (
            partitionKey === createGroupsPartitionKey({ tenant }) ||
            partitionKey === createModelsPartitionKey({ tenant }) ||
            EntryPartitionKey.parse(tenant, partitionKey) !== null
        );
    }

    /* The reader finds an entry by its latest item, so it misses one that has none. */
    public getMainSortKey(tenant: string, partitionKey: string): string | null {
        const isEntry = EntryPartitionKey.parse(tenant, partitionKey) !== null;
        return isEntry ? EntrySortKey.latest().toString() : null;
    }
}

export const CmsPartitions = KnownPartitions.createImplementation({
    implementation: CmsPartitionsImpl,
    dependencies: []
});
