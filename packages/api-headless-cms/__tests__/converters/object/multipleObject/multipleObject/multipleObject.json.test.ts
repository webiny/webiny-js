import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createModel } from "../../../mocks/model.js";
import { createModelField } from "../../../mocks/field.js";
import { getConverters } from "../../../__helpers/converters.js";
import { type IConvertersResponse } from "../../../__helpers/converters.js";

const plainValue = {
    profile: {
        configs: [
            {
                data: [
                    {
                        metadata: { theme: "dark", layout: "grid" }
                    },
                    {
                        metadata: { theme: "light", layout: "list" }
                    }
                ]
            },
            {
                data: [
                    {
                        metadata: { theme: "auto", layout: "table" }
                    }
                ]
            }
        ]
    }
};
const convertedValue = {
    "object@profileId": {
        "object@configsId": [
            {
                "object@dataId": [
                    {
                        "json@metadataId": { theme: "dark", layout: "grid" }
                    },
                    {
                        "json@metadataId": { theme: "light", layout: "list" }
                    }
                ]
            },
            {
                "object@dataId": [
                    {
                        "json@metadataId": { theme: "auto", layout: "table" }
                    }
                ]
            }
        ]
    }
};

const model = createModel({
    fields: [
        createModelField({
            fieldId: "profile",
            type: "object",
            list: false,
            settings: {
                fields: [
                    createModelField({
                        fieldId: "configs",
                        type: "object",
                        list: true,
                        settings: {
                            fields: [
                                createModelField({
                                    fieldId: "data",
                                    type: "object",
                                    list: true,
                                    settings: {
                                        fields: [
                                            createModelField({
                                                fieldId: "metadata",
                                                type: "json",
                                                list: false
                                            })
                                        ]
                                    }
                                })
                            ]
                        }
                    })
                ]
            }
        })
    ]
});

describe("object storage converter - single object with multiple objects with multiple nested objects with json child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert single object with multiple objects with multiple nested objects with json child to and from storage", async () => {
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
