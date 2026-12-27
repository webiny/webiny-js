import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";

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
     * An entry is copied until all its revisions have expired. DynamoDB deletes expired items in its
     * own time, and Postgres never does.
     */
    static hasExpired(revisions: Pick<StoredEntryRevisionData, "expiresAt">[], now: Date): boolean {
        const nowInSeconds = now.getTime() / 1000;
        return revisions.every(({ expiresAt }) => {
            return typeof expiresAt === "number" && expiresAt <= nowInSeconds;
        });
    }

    toRecord(cursor: string, now: Date): TenantDataRecord<StoredEntryData> {
        const { modelId, revisions } = this.data;
        const hasExpired = StoredEntry.hasExpired(
            revisions.map(({ data }) => data),
            now
        );
        return TenantDataRecord.create({
            cursor,
            type: modelId,
            items: revisions.length,
            skipped: StoredEntry.isLeftBehind(modelId) || hasExpired,
            data: this.data
        });
    }

    toRevisions(): StandaloneEntryRevision[] {
        const { modelId, entryId, revisions } = this.data;
        return revisions.map(({ data, isLatest, isPublished }) => {
            return { ...data, modelId, entryId, isLatest, isPublished };
        });
    }
}
