import { Result } from "@webiny/feature/api";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import type { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import type { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import type { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import type { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import type { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";

/*
 * Plain helpers the OAuth repositories share to read and write entries of the private OAuth
 * models through the CMS use cases they inject. They run in whatever scope the use cases belong
 * to; the code that resolves the repository picks the scope.
 */

const ENTRY_NOT_FOUND = "Cms/Entry/NotFound";

// The most entries one list call reads.
const PAGE_SIZE = 100;

// The most entries `DeleteMultipleEntriesUseCase` takes at once.
const DELETE_BATCH_SIZE = 50;

export interface OAuthRecord<TValues> {
    id: string;
    values: TValues;
}

export interface OAuthRecordInput<TValues> {
    id: string;
    values: TValues;
    /*
     * When the record stops mattering, ms since the epoch. Given to the CMS as the entry's
     * `expiresAt`, so storage that supports it (DynamoDB's TTL) deletes the record on its own.
     */
    expiresAt: number | null;
}

// Every OAuth record has one revision.
const toRevisionId = (id: string): string => {
    return `${id}#0001`;
};

const toError = (model: CmsModel | string, error: unknown): OAuthPersistenceError => {
    const modelId = typeof model === "string" ? model : model.modelId;
    if (error instanceof Error) {
        return new OAuthPersistenceError(modelId, error);
    }
    return new OAuthPersistenceError(modelId, { message: String(error) });
};

export const loadModel = async (
    getModel: GetModelUseCase.Interface,
    modelId: string
): Promise<Result<CmsModel, OAuthPersistenceError>> => {
    const result = await getModel.execute(modelId);
    if (result.isFail()) {
        return Result.fail(toError(modelId, result.error));
    }
    return Result.ok(result.value);
};

// A record that doesn't exist is `null`, not an error: for a presented token that is an ordinary answer.
export const getRecord = async <TValues>(
    getEntryById: GetEntryByIdUseCase.Interface,
    model: CmsModel,
    id: string
): Promise<Result<OAuthRecord<TValues> | null, OAuthPersistenceError>> => {
    const result = await getEntryById.execute<CmsEntryValues>(model, toRevisionId(id));
    if (result.isFail()) {
        if (result.error.code === ENTRY_NOT_FOUND) {
            return Result.ok(null);
        }
        return Result.fail(toError(model, result.error));
    }

    const entry = result.value;
    return Result.ok({ id: entry.entryId, values: entry.values as TValues });
};

export const createRecord = async <TValues>(
    createEntry: CreateEntryUseCase.Interface,
    model: CmsModel,
    input: OAuthRecordInput<TValues>
): Promise<Result<void, OAuthPersistenceError>> => {
    let expiresAt: Date | undefined;
    if (input.expiresAt !== null) {
        expiresAt = new Date(input.expiresAt);
    }

    const values = input.values as CmsEntryValues;
    const result = await createEntry.execute(model, { id: input.id, values, expiresAt });
    if (result.isFail()) {
        return Result.fail(toError(model, result.error));
    }
    return Result.ok();
};

// `expiresAt` (ms, or `null` for never) replaces the entry's own; leave it out to keep that.
export const updateRecord = async <TValues>(
    updateEntry: UpdateEntryUseCase.Interface,
    model: CmsModel,
    id: string,
    values: Partial<TValues>,
    expiresAt?: number | null
): Promise<Result<void, OAuthPersistenceError>> => {
    const input: { values: CmsEntryValues; expiresAt?: Date | null } = {
        values: values as CmsEntryValues
    };
    if (expiresAt !== undefined) {
        input.expiresAt = expiresAt === null ? null : new Date(expiresAt);
    }
    const result = await updateEntry.execute(model, toRevisionId(id), input);
    if (result.isFail()) {
        return Result.fail(toError(model, result.error));
    }
    return Result.ok();
};

export const deleteRecord = async (
    deleteEntry: DeleteEntryUseCase.Interface,
    model: CmsModel,
    id: string
): Promise<Result<void, OAuthPersistenceError>> => {
    const result = await deleteEntry.execute(model, id, { permanently: true });
    if (result.isFail()) {
        // Already gone is what the caller wanted.
        if (result.error.code === ENTRY_NOT_FOUND) {
            return Result.ok();
        }
        return Result.fail(toError(model, result.error));
    }
    return Result.ok();
};

// Many records at once, in as few storage calls as the CMS allows.
export const deleteRecords = async (
    deleteMultipleEntries: DeleteMultipleEntriesUseCase.Interface,
    model: CmsModel,
    ids: string[]
): Promise<Result<void, OAuthPersistenceError>> => {
    for (let start = 0; start < ids.length; start += DELETE_BATCH_SIZE) {
        const entries = ids.slice(start, start + DELETE_BATCH_SIZE);
        const result = await deleteMultipleEntries.execute(model, { entries });
        if (result.isFail()) {
            return Result.fail(toError(model, result.error));
        }
    }
    return Result.ok();
};

export interface ListRecordsParams {
    // Matched against the record's values, e.g. `{ identityId: "abc", tenants_in: ["acme"] }`.
    where: Record<string, string | string[]>;
    limit: number;
}

// Every page, up to `limit` records in all.
export const listRecords = async <TValues>(
    listLatestEntries: ListLatestEntriesUseCase.Interface,
    model: CmsModel,
    params: ListRecordsParams
): Promise<Result<OAuthRecord<TValues>[], OAuthPersistenceError>> => {
    const records: OAuthRecord<TValues>[] = [];
    let after: string | undefined;
    do {
        const result = await listLatestEntries.execute<CmsEntryValues>(model, {
            where: { values: params.where },
            limit: Math.min(PAGE_SIZE, params.limit - records.length),
            after
        });
        if (result.isFail()) {
            return Result.fail(toError(model, result.error));
        }

        for (const entry of result.value.entries) {
            records.push({ id: entry.entryId, values: entry.values as TValues });
        }

        const { hasMoreItems, cursor } = result.value.meta;
        after = hasMoreItems && cursor ? cursor : undefined;
    } while (after && records.length < params.limit);

    return Result.ok(records);
};
