import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createModel } from "../../mocks/model.js";
import { createModelField } from "../../mocks/field.js";
import { getConverters } from "../../__helpers/converters.js";
import { type IConvertersResponse } from "../../__helpers/converters.js";

const plainValue = {
    article: {
        description:
            "This is a long text description that spans multiple paragraphs and contains detailed information."
    }
};
const convertedValue = {
    "object@articleId": {
        "long-text@descriptionId":
            "This is a long text description that spans multiple paragraphs and contains detailed information."
    }
};

const model = createModel({
    fields: [
        createModelField({
            fieldId: "article",
            type: "object",
            list: false,
            settings: {
                fields: [
                    createModelField({
                        fieldId: "description",
                        type: "long-text",
                        list: false
                    })
                ]
            }
        })
    ]
});

describe("object storage converter - single object with single long-text child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert object field with single long-text child to and from storage", async () => {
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
