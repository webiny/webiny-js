import { KnownPartitions } from "@webiny/db-dynamodb";
import { CorePartitionKey } from "~/domain/CorePartitionKey.js";

/* Users, roles, teams and API keys, and the tenant's own record, which is root's and stays there. */
class CorePartitionsImpl implements KnownPartitions.Interface {
    public has(tenant: string, partitionKey: string): boolean {
        return CorePartitionKey.parse(tenant, partitionKey) !== null;
    }
}

export const CorePartitions = KnownPartitions.createImplementation({
    implementation: CorePartitionsImpl,
    dependencies: []
});
