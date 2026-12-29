import { Expiry } from "@webiny/api-core/domain/tenancy/Expiry.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { EntryKey } from "./EntryKey.js";

export interface StoredEntryRevisionData {
    id: string;
    version: number;
    wbyDeleted?: boolean | null;
    /* In seconds. */
    expiresAt?: number | null;
    /* By `storageId`, and not compressed. Values of fields the model no longer has are kept. */
    values: Record<string, unknown>;
    [key: string]: unknown;
}

export interface StoredEntryRevision {
    isLatest: boolean;
    isPublished: boolean;
    data: StoredEntryRevisionData;
}

/* A revision on its own, with what it has from its entry. */
export interface StandaloneEntryRevision extends StoredEntryRevisionData {
    modelId: string;
    entryId: string;
    isLatest: boolean;
    isPublished: boolean;
}

export interface StoredEntryData {
    modelId: string;
    entryId: string;
    revisions: StoredEntryRevision[];
}

/* An entry with all its revisions, as every storage hands it over to a copy. */
export class StoredEntry {
    /* Background tasks, their logs and record locks: they belong to work in progress, which doesn't move. */
    private static readonly MODELS_LEFT_BEHIND = ["wbyTask", "wbyTaskLog", "wbyRecordLock"];

    private constructor(private readonly data: StoredEntryData) {}

    static from(data: StoredEntryData): StoredEntry {
        return new StoredEntry(data);
    }

    /* No entry of this model is copied. */
    static isLeftBehind(modelId: string): boolean {
        return StoredEntry.MODELS_LEFT_BEHIND.includes(modelId);
    }

    /*
     * An entry expires with the last of its revisions. DynamoDB deletes expired items in its own time,
     * and Postgres never does. `null` when a revision never expires.
     */
    static expiresAt(revisions: Pick<StoredEntryRevisionData, "expiresAt">[]): string | null {
        const times = revisions.map(({ expiresAt }) => {
            return typeof expiresAt === "number" ? expiresAt * 1000 : Infinity;
        });
        const last = Math.max(...times);
        return last === Infinity ? null : new Date(last).toISOString();
    }

    /* Without a cursor, its place is its key. */
    toRecord(now: Date, cursor?: string): TenantDataRecord<StoredEntryData> {
        const { modelId, entryId, revisions } = this.data;
        const key = EntryKey.create(modelId, entryId).toString();
        const expiresAt = StoredEntry.expiresAt(revisions.map(({ data }) => data));
        const hasExpired = Expiry.from(expiresAt).hasPassed(now);
        return TenantDataRecord.create({
            key,
            cursor: cursor ?? key,
            type: modelId,
            skipped: StoredEntry.isLeftBehind(modelId) || hasExpired,
            expiresAt,
            data: this.data
        });
    }

    get latest(): StoredEntryRevision | undefined {
        return this.data.revisions.find(revision => revision.isLatest);
    }

    toRevisions(): StandaloneEntryRevision[] {
        const { modelId, entryId, revisions } = this.data;
        return revisions.map(({ data, isLatest, isPublished }) => {
            return { ...data, modelId, entryId, isLatest, isPublished };
        });
    }
}
