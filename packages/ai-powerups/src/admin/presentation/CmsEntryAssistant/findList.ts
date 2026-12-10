import type { FormModel } from "@webiny/app-admin";
import { findField } from "./findField.js";
import { isObjectField } from "./isObjectField.js";

/** The list at a path, for the tools that add, move and remove its items. */
export const findList = (form: FormModel.FormVM, path: string): FormModel.ObjectFieldVM => {
    const field = findField(form, path);
    if (!isObjectField(field) || !field.isList) {
        throw new Error(`"${path}" is not a list. Set its value with setEntryFieldValues.`);
    }
    return field;
};
