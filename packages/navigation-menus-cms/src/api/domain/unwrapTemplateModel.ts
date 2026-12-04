import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CmsNavigationModelNotFoundError } from "./errors.js";
import { isNavigationModel } from "./isNavigationModel.js";

const MODEL_NOT_FOUND_CODE = "Cms/Model/NotFound";

/**
 * The model of a `GetModelUseCase` read for a template field. A missing or not eligible model
 * throws `CmsNavigationModelNotFoundError`; any other failure (including not authorized)
 * is thrown as it is.
 */
export function unwrapTemplateModel(
    modelId: string,
    result: Result<CmsModel, GetModelUseCase.Error>
): CmsModel {
    if (result.isFail()) {
        if (result.error.code === MODEL_NOT_FOUND_CODE) {
            throw new CmsNavigationModelNotFoundError(modelId);
        }
        throw result.error;
    }
    if (!isNavigationModel(result.value)) {
        throw new CmsNavigationModelNotFoundError(modelId);
    }
    return result.value;
}
