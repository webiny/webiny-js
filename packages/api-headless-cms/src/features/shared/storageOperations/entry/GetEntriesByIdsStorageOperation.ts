import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetByIdsParams } from "~/types/index.js";

export interface IGetEntriesByIdsStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetByIdsParams
    ): Promise<CmsEntry<T>[]>;
}

export const GetEntriesByIdsStorageOperation = createAbstraction<IGetEntriesByIdsStorageOperation>(
    "Cms/Entry/GetEntriesByIdsStorageOperation"
);

export namespace GetEntriesByIdsStorageOperation {
    export type Interface = IGetEntriesByIdsStorageOperation;
}
