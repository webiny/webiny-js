import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsListParams } from "~/types/index.js";
import type { CmsEntryStorageOperationsListResponse } from "~/types/index.js";

export interface IListEntriesStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsListParams
    ): Promise<CmsEntryStorageOperationsListResponse<CmsEntry<T>>>;
}

export const ListEntriesStorageOperation = createAbstraction<IListEntriesStorageOperation>(
    "Cms/Entry/ListEntriesStorageOperation"
);

export namespace ListEntriesStorageOperation {
    export type Interface = IListEntriesStorageOperation;
}
