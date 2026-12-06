import type { FormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CreateModelUseCase } from "~/features/model/createModel/abstractions.js";

/**
 * Reads the `invalidFields` the API returns with a `Cms/Model/ValidationError` and turns them
 * into form errors keyed by the field path. Any other error has none.
 */
export const getInvalidFieldErrors = (error: CreateModelUseCase.Error): FormModel.FormError[] => {
    if (!error.is("Cms/Model/ValidationError")) {
        return [];
    }

    const invalidFields = error.data?.invalidFields;
    if (!invalidFields) {
        return [];
    }

    return Object.entries(invalidFields).map(([path, invalidField]) => ({
        path,
        message: invalidField.message
    }));
};
