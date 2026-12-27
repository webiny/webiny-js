import { createAbstraction } from "@webiny/feature/api";

export interface IKnownPartitions {
    /*
     * Whether this package stores the partition, and a copy of the tenant deals with it: it's copied,
     * rebuilt, or left behind on purpose.
     */
    has(tenant: string, partitionKey: string): boolean;
    /*
     * The sort key of the item that a copy finds the partition by: without that item, the others are
     * damaged and aren't copied. `null`, or no method, when there's no such item.
     */
    getMainSortKey?(tenant: string, partitionKey: string): string | null;
}

/*
 * Every package that stores a tenant's items in the main table, with their `GSI_TENANT`, registers one.
 * When a tenant is copied to another storage, the items that nobody knows are reported.
 */
export const KnownPartitions = createAbstraction<IKnownPartitions>("Db/DynamoDB/KnownPartitions");

export namespace KnownPartitions {
    export type Interface = IKnownPartitions;
}
