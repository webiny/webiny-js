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
            attachments: [
                "https://example.com/files/file1.pdf",
                "https://example.com/files/file2.pdf"
            ]
        },
        {
            attachments: ["https://example.com/files/file3.pdf"]
        },
        {
            attachments: [
                "https://example.com/files/file4.pdf",
                "https://example.com/files/file5.pdf",
                "https://example.com/files/file6.pdf"
            ]
        }
    ]
};
const convertedValue = {
    "object@profilesId": [
        {
            "file@attachmentsId": [
                "https://example.com/files/file1.pdf",
                "https://example.com/files/file2.pdf"
            ]
        },
        {
            "file@attachmentsId": ["https://example.com/files/file3.pdf"]
        },
        {
            "file@attachmentsId": [
                "https://example.com/files/file4.pdf",
                "https://example.com/files/file5.pdf",
                "https://example.com/files/file6.pdf"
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
                        fieldId: "attachments",
                        type: "file",
                        list: true
                    })
                ]
            }
        })
    ]
});

describe("object storage converter - multiple objects with multiple file child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert multiple objects with multiple file child to and from storage", async () => {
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
