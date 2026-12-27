import { KnownPartitions } from "@webiny/db-dynamodb";
import { WebsocketsConnectionRegistry } from "./WebsocketsConnectionRegistry.js";

/* Open connections aren't copied: a client connects again. */
class ConnectionPartitionsImpl implements KnownPartitions.Interface {
    public has(_tenant: string, partitionKey: string): boolean {
        return partitionKey === WebsocketsConnectionRegistry.PARTITION_KEY;
    }
}

export const ConnectionPartitions = KnownPartitions.createImplementation({
    implementation: ConnectionPartitionsImpl,
    dependencies: []
});
