import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createModel } from "../mocks/model.js";
import { createModelField } from "../mocks/field.js";
import { getConverters } from "../__helpers/converters.js";
import { type IConvertersResponse } from "../__helpers/converters.js";

const plainValue = {
    profiles: [
        {
            sections: [
                "First profile with <strong>bold</strong>.",
                "First profile with <em>italic</em>."
            ]
        },
        {
            sections: ["Second profile with <u>underline</u>."]
        },
        {
            sections: [
                "Third profile section 1.",
                "Third profile section 2.",
                "Third profile section 3."
            ]
        }
    ]
};
const convertedValue = {
    "object@profilesId": [
        {
            "rich-text@sectionsId": [
                "First profile with <strong>bold</strong>.",
                "First profile with <em>italic</em>."
            ]
        },
        {
            "rich-text@sectionsId": ["Second profile with <u>underline</u>."]
        },
        {
            "rich-text@sectionsId": [
                "Third profile section 1.",
                "Third profile section 2.",
                "Third profile section 3."
            ]
        }
    ]
};

const model = createModel({
    fields: [
        createModelField({
            fieldId: "profiles",
            type: "object",
            list: true,
            settings: {
                fields: [
                    createModelField({
                        fieldId: "sections",
                        type: "rich-text",
                        list: true
                    })
                ]
            }
        })
    ]
});

describe("object storage converter - multiple objects with multiple rich-text child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert multiple objects with multiple rich-text child to and from storage", async () => {
        const { convertFromStorage, convertToStorage } = converters;

        const storageResult = convertToStorage({
            fields: model.fields,
            values: plainValue
        });

        expect(storageResult).toEqual(convertedValue);

        const fromStorageResult = convertFromStorage({
            fields: model.fields,
            values: storageResult
        });

        expect(fromStorageResult).toEqual(plainValue);
    });
});
