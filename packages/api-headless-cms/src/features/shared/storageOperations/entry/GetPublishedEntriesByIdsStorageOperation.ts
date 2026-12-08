import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetPublishedByIdsParams } from "~/types/index.js";

export interface IGetPublishedEntriesByIdsStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetPublishedByIdsParams
    ): Promise<CmsEntry<T>[]>;
}

export const GetPublishedEntriesByIdsStorageOperation =
    createAbstraction<IGetPublishedEntriesByIdsStorageOperation>(
        "Cms/Entry/GetPublishedEntriesByIdsStorageOperation"
    );

export namespace GetPublishedEntriesByIdsStorageOperation {
    export type Interface = IGetPublishedEntriesByIdsStorageOperation;
}
