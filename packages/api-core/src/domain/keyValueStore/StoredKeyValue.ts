import { KEY_VALUES } from "~/domain/tenancy/coreDataKinds.js";
import { Expiry } from "~/domain/tenancy/Expiry.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

/* Plain JSON. */
export interface StoredKeyValueData {
    key: string;
    value: unknown;
    collection: string | null;
    expiresAt: string | null;
}

/* A record of a tenant's own key-value store, as every storage hands it over to a copy. */
export class StoredKeyValue {
    private constructor(private readonly data: StoredKeyValueData) {}

    static from(data: StoredKeyValueData): StoredKeyValue {
        return new StoredKeyValue(data);
    }

    toRecord(cursor: string, now: Date): TenantDataRecord<StoredKeyValueData> {
        const { key, expiresAt } = this.data;
        const skipped = Expiry.from(expiresAt).hasPassed(now);
        return TenantDataRecord.single(KEY_VALUES, cursor, this.data, { key, skipped, expiresAt });
    }
}
