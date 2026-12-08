import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createModel } from "./mocks/model.js";
import { createModelField } from "./mocks/field.js";
import { getConverters } from "./__helpers/converters.js";
import { type IConvertersResponse } from "./__helpers/converters.js";

const plainValue = {
    contents: [
        "First rich text with <strong>bold</strong> formatting.",
        "Second rich text with <em>italic</em> formatting.",
        "Third rich text with <u>underline</u> formatting."
    ]
};
const convertedValue = {
    "rich-text@contentsId": [
        "First rich text with <strong>bold</strong> formatting.",
        "Second rich text with <em>italic</em> formatting.",
        "Third rich text with <u>underline</u> formatting."
    ]
};

const model = createModel({
    fields: [
        createModelField({
            fieldId: "contents",
            type: "rich-text",
            list: true
        })
    ]
});

describe("rich-text storage converter", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert multiple rich-text field value to and from storage", async () => {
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
