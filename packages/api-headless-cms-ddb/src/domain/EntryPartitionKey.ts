import { parseIdentifier } from "@webiny/utils";
import WebinyError from "@webiny/error";

/* The partition of all items of one entry in the main table: `T#<tenant>#CMS#CME#<entry id>`. */
export class EntryPartitionKey {
    private constructor(
        private readonly tenant: string,
        public readonly entryId: string
    ) {}

    /* `id` can be a revision's. */
    static from(tenant: string, id: string): EntryPartitionKey {
        return new EntryPartitionKey(tenant, parseIdentifier(id).id);
    }

    /* `null` when it isn't the key of an entry of this tenant. */
    static parse(tenant: string, value: string): EntryPartitionKey | null {
        const prefix = `${EntryPartitionKey.baseOf(tenant)}#`;
        return value.startsWith(prefix)
            ? new EntryPartitionKey(tenant, value.slice(prefix.length))
            : null;
    }

    /* What every key about the tenant's entries starts with, also the ones by model. */
    static baseOf(tenant: string): string {
        if (!tenant) {
            throw new WebinyError(`Missing tenant variable when creating entry basePartitionKey`);
        }
        return `T#${tenant}#CMS#CME`;
    }

    toString(): string {
        return `${EntryPartitionKey.baseOf(this.tenant)}#${this.entryId}`;
    }
}
