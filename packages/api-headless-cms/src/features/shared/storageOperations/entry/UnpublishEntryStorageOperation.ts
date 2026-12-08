import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsEntryStorageOperationsUnpublishParams } from "~/types/index.js";

export interface IUnpublishEntryStorageOperation {
    execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsUnpublishParams<T>
    ): Promise<CmsEntry<T>>;
}

export const UnpublishEntryStorageOperation = createAbstraction<IUnpublishEntryStorageOperation>(
    "Cms/Entry/UnpublishEntryStorageOperation"
);

export namespace UnpublishEntryStorageOperation {
    export type Interface = IUnpublishEntryStorageOperation;
}
