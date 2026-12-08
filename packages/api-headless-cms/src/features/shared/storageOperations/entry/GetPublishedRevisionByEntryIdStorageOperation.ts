import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsGetPublishedRevisionParams } from "~/types/index.js";

export interface IGetPublishedRevisionByEntryIdStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsGetPublishedRevisionParams
    ): Promise<CmsEntry<T> | null>;
}

export const GetPublishedRevisionByEntryIdStorageOperation =
    createAbstraction<IGetPublishedRevisionByEntryIdStorageOperation>(
        "Cms/Entry/GetPublishedRevisionByEntryIdStorageOperation"
    );

export namespace GetPublishedRevisionByEntryIdStorageOperation {
    export type Interface = IGetPublishedRevisionByEntryIdStorageOperation;
}
