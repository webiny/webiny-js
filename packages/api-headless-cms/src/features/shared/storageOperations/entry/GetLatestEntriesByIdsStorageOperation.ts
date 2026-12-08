import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetLatestByIdsParams } from "~/types/index.js";

export interface IGetLatestEntriesByIdsStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetLatestByIdsParams
    ): Promise<CmsEntry<T>[]>;
}

export const GetLatestEntriesByIdsStorageOperation =
    createAbstraction<IGetLatestEntriesByIdsStorageOperation>(
        "Cms/Entry/GetLatestEntriesByIdsStorageOperation"
    );

export namespace GetLatestEntriesByIdsStorageOperation {
    export type Interface = IGetLatestEntriesByIdsStorageOperation;
}
