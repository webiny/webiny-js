import type {
    CmsEntry,
    CmsEntryValues,
    CmsStorageEntry,
    StorageOperationsCmsModel
} from "@webiny/api-headless-cms/types/index.js";

export interface IEntryRow {
    tenant: string;
    model_id: string;
    id: string;
    entry_id: string;
    version: number;
    is_latest: boolean;
    is_published: boolean;
    wby_deleted: boolean;
    data: CmsStorageEntry;
}

/* What a row is made from. The rest of the entry is only in its `data`. */
type StoredRevision = Pick<CmsStorageEntry, "id" | "entryId" | "modelId" | "version"> &
    Partial<Pick<CmsStorageEntry, "isLatest" | "isPublished" | "wbyDeleted">> & {
        values: Record<string, unknown>;
    };

/* One revision of an entry, as the entries table has it. */
export class EntryRow {
    /* Named one by one where rows are compared, so that a new one doesn't make them differ. */
    static readonly COLUMNS: readonly (keyof IEntryRow)[] = [
        "tenant",
        "model_id",
        "id",
        "entry_id",
        "version",
        "is_latest",
        "is_published",
        "wby_deleted",
        "data"
    ];

    /*
     * The escapes in JSON text that `jsonb` refuses: a NUL character, and half of a surrogate pair
     * (`JSON.stringify` escapes a half only when the other one is missing). An escaped backslash is
     * matched too, so that the text after it isn't taken for an escape.
     */
    private static readonly REFUSED_ESCAPES = /\\(?:\\|u0000|ud[89a-f][0-9a-f]{2})/g;

    private constructor(
        private readonly columns: Omit<IEntryRow, "data">,
        private readonly json: string
    ) {}

    get id(): string {
        return this.columns.id;
    }

    get modelId(): string {
        return this.columns.model_id;
    }

    /*
     * Values are stored by `storageId` (as in the DynamoDB storages), not by `fieldId`: a field
     * renamed in the admin UI keeps its `storageId`, so its stored values stay with it, and a field
     * deleted and added again under the same name gets a new `storageId`, so it doesn't see the old
     * field's values.
     *
     * `tenant` is the storage's scope tenant (`ScopeTenant`). The operation checked the entry's own
     * against it already.
     */
    static fromEntry(
        entry: CmsStorageEntry,
        model: StorageOperationsCmsModel,
        tenant: string
    ): EntryRow {
        const { fields } = model;
        const values = model.convertValueKeyToStorage({ fields, values: entry.values });
        return EntryRow.fromStored({ ...entry, values }, tenant);
    }

    /*
     * `revision` has its values by `storageId`. The row and its data get `tenant`, whatever the
     * revision carries.
     */
    static fromStored(revision: StoredRevision, tenant: string): EntryRow {
        const columns = {
            tenant,
            model_id: revision.modelId,
            id: revision.id,
            entry_id: revision.entryId,
            version: revision.version,
            is_latest: !!revision.isLatest,
            is_published: !!revision.isPublished,
            wby_deleted: !!revision.wbyDeleted
        };
        return new EntryRow(columns, JSON.stringify({ ...revision, tenant }));
    }

    /* The entry of a row that was read, with its values by `fieldId` again. */
    static toEntry<T extends CmsEntryValues = CmsEntryValues>(
        row: Pick<IEntryRow, "data">,
        model: StorageOperationsCmsModel
    ): CmsEntry<T> {
        const { fields } = model;
        const values = model.convertValueKeyFromStorage({ fields, values: row.data.values });
        return { ...row.data, values } as unknown as CmsEntry<T>;
    }

    /*
     * The row without the characters `jsonb` refuses, or this one when it has none. A NUL shows
     * nothing, so it's removed. Half a pair becomes U+FFFD, which is how it's shown already.
     */
    withStorableText(): EntryRow {
        const json = this.json.replace(EntryRow.REFUSED_ESCAPES, escape => {
            if (escape === "\\\\") {
                return escape;
            }
            return escape === "\\u0000" ? "" : "\ufffd";
        });
        return json === this.json ? this : new EntryRow(this.columns, json);
    }

    toColumns(): IEntryRow {
        // jsonb; serialized explicitly so Date values become ISO strings, as in the SQL storage.
        return { ...this.columns, data: this.json as unknown as CmsStorageEntry };
    }
}
