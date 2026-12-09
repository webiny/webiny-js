import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/abstractions.js";
import { LANGUAGE_MODEL_ID } from "@webiny/languages/shared/constants.js";

export interface CreateLanguageParams {
    name: string;
    code: string;
    /** Defaults to true. */
    enabled?: boolean;
    /** Defaults to false. */
    isDefault?: boolean;
}

export const createLanguage = async (context: ApiCoreContext, values: CreateLanguageParams) => {
    const getModel = context.container.resolve(GetModelUseCase);
    const createEntry = context.container.resolve(CreateEntryUseCase);

    const modelResult = await getModel.execute(LANGUAGE_MODEL_ID);
    if (modelResult.isFail()) {
        throw modelResult.error;
    }

    const result = await createEntry.execute(modelResult.value, {
        values: {
            name: values.name,
            code: values.code,
            direction: "ltr",
            isDefault: values.isDefault ?? false,
            enabled: values.enabled ?? true
        }
    });
    if (result.isFail()) {
        throw result.error;
    }

    return result.value;
};
