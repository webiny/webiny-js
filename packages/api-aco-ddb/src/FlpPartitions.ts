import { KnownPartitions } from "@webiny/db-dynamodb";
import { FlpPartitionKey } from "~/domain/FlpPartitionKey.js";

/* Folder permissions. A copy works them out again from the folders. */
class FlpPartitionsImpl implements KnownPartitions.Interface {
    public has(tenant: string, partitionKey: string): boolean {
        return FlpPartitionKey.parse(tenant, partitionKey) !== null;
    }
}

export const FlpPartitions = KnownPartitions.createImplementation({
    implementation: FlpPartitionsImpl,
    dependencies: []
});
