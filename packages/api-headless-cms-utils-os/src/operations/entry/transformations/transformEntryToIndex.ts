import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsStorageEntry } from "@webiny/api-headless-cms/types/index.js";
import type { StorageOperationsCmsModel } from "@webiny/api-headless-cms/types/index.js";
import { prepareEntryToIndex } from "~/helpers/index.js";
import type { CmsEntryOpenSearchFieldIndexRegistry } from "~/features/CmsEntryOpenSearchFieldIndex/index.js";

interface TransformEntryToIndexParams<T extends CmsEntryValues = CmsEntryValues> {
    model: StorageOperationsCmsModel<T>;
    entry: CmsEntry<T>;
    storageEntry: CmsStorageEntry<T>;
    fieldIndexRegistry: CmsEntryOpenSearchFieldIndexRegistry.Interface;
}

export const transformEntryToIndex = <T extends CmsEntryValues = CmsEntryValues>(
    params: TransformEntryToIndexParams<T>
) => {
    const { model, entry, storageEntry, fieldIndexRegistry } = params;
    const result = prepareEntryToIndex<T>({
        model,
        entry: structuredClone(entry),
        storageEntry: structuredClone(storageEntry),
        fieldIndexRegistry
    });

    delete result["PK"];
    delete result["SK"];
    delete result["GSI1_PK"];
    delete result["GSI1_SK"];
    delete result["published"];
    delete result["latest"];

    return result;
};
