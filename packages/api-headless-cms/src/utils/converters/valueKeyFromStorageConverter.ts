import type { CmsModelConverterCallable } from "./ConverterCollection.js";
import { ConverterCollection } from "./ConverterCollection.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { ConverterCollectionConvertParams } from "./types.js";
import type { CmsModelFieldToGraphQLRegistry } from "~/features/graphql/index.js";
import type { CmsModelFieldConverterPlugin } from "~/plugins/index.js";

interface Params {
    model: Pick<CmsModel, "fields">;
    fieldConverters: CmsModelFieldConverterPlugin[];
    fieldRegistry: CmsModelFieldToGraphQLRegistry.Interface;
}

export const createValueKeyFromStorageConverter = <T extends CmsEntryValues = CmsEntryValues>(
    params: Params
): CmsModelConverterCallable<T> => {
    const { fieldConverters, model, fieldRegistry } = params;

    const converters = new ConverterCollection({
        fieldConverters,
        fieldRegistry
    });

    return <T extends CmsEntryValues = CmsEntryValues>({
        fields,
        values
    }: ConverterCollectionConvertParams<T>) => {
        const result = converters.convertFromStorage<T>({
            fields: fields || model.fields,
            values
        });
        return result || ({} as T);
    };
};
