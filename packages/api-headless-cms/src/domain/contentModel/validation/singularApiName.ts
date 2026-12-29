import WebinyError from "@webiny/error";
import type { CmsModel } from "~/types/index.js";
import { ModelApiNames } from "~/domain/contentModel/ModelApiNames.js";

interface Params {
    existingModel: Pick<CmsModel, "singularApiName" | "pluralApiName">;
    model: Pick<CmsModel, "singularApiName" | "pluralApiName">;
}

export const validateSingularApiName = (params: Params): void => {
    const { existingModel, model } = params;
    const takenField = ModelApiNames.from(existingModel).findField(model.singularApiName);

    if (takenField === "singularApiName") {
        throw new WebinyError(
            `Content model with singularApiName "${model.singularApiName}" already exists.`,
            "MODEL_SINGULAR_API_NAME_EXISTS",
            {
                input: model.singularApiName
            }
        );
    } else if (takenField === "pluralApiName") {
        throw new WebinyError(
            `Content model with pluralApiName "${model.singularApiName}" already exists.`,
            "MODEL_PLURAL_API_NAME_EXISTS",
            {
                input: model.singularApiName
            }
        );
    }
};
