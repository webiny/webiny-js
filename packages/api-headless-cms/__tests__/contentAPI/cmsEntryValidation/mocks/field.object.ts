import type { CreateFieldInput } from "./fields";
import { createBooleanField } from "./fields";
import { createDateField } from "./fields";
import { createDateTimeField } from "./fields";
import { createField } from "./fields";
import { createFieldFieldId } from "./fields";
import { createFileField } from "./fields";
import { createLongTextField } from "./fields";
import { createNumberField } from "./fields";
import { createReferenceField } from "./fields";
import { createRichTextField } from "./fields";
import { createTextField } from "./fields";
import { createTimeField } from "./fields";

export const createObjectField = (params: Partial<CreateFieldInput> = {}) => {
    const parentParams = {
        parentId: createFieldFieldId(
            {
                fieldId: "nested",
                list: params.list
            },
            params.parentId
        )
    };
    return createField({
        id: "nested",
        type: "object",
        fieldId: "nested",
        label: "Nested",
        validation: [
            {
                name: "required",
                message: "Nested object is required."
            }
        ],
        settings: {
            fields: [
                createTextField(parentParams),
                createLongTextField(parentParams),
                createRichTextField(parentParams),
                createNumberField(parentParams),
                createBooleanField(parentParams),
                createDateField(parentParams),
                createTimeField(parentParams),
                createDateTimeField(parentParams),
                createFileField(parentParams),
                createReferenceField(parentParams)
            ]
        },
        ...params
    });
};
