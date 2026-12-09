import type { FormModel } from "@webiny/app-admin";

export const isObjectField = (field: FormModel.FieldVM): field is FormModel.ObjectFieldVM => {
    return field.type === "object";
};
