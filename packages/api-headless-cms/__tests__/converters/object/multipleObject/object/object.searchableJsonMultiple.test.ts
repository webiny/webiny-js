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
        searches: [
            {
                data: {
                    searchableItems: [
                        { name: "Item 1", tags: ["featured"] },
                        { name: "Item 2", tags: ["new"] }
                    ]
                }
            },
            {
                data: {
                    searchableItems: [{ name: "Item 3", tags: ["sale", "popular"] }]
                }
            },
            {
                data: {
                    searchableItems: [
                        { name: "Item 4", tags: ["trending"] },
                        { name: "Item 5", tags: ["featured", "sale"] },
                        { name: "Item 6", tags: ["new", "popular"] }
                    ]
                }
            }
        ]
    }
};
const convertedValue = {
    "object@profileId": {
        "object@searchesId": [
            {
                "object@dataId": {
                    "searchable-json@searchableItemsId": [
                        { name: "Item 1", tags: ["featured"] },
                        { name: "Item 2", tags: ["new"] }
                    ]
                }
            },
            {
                "object@dataId": {
                    "searchable-json@searchableItemsId": [
                        { name: "Item 3", tags: ["sale", "popular"] }
                    ]
                }
            },
            {
                "object@dataId": {
                    "searchable-json@searchableItemsId": [
                        { name: "Item 4", tags: ["trending"] },
                        { name: "Item 5", tags: ["featured", "sale"] },
                        { name: "Item 6", tags: ["new", "popular"] }
                    ]
                }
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
                        fieldId: "searches",
                        type: "object",
                        list: true,
                        settings: {
                            fields: [
                                createModelField({
                                    fieldId: "data",
                                    type: "object",
                                    list: false,
                                    settings: {
                                        fields: [
                                            createModelField({
                                                fieldId: "searchableItems",
                                                type: "searchable-json",
                                                list: true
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

describe("object storage converter - single object with multiple objects with nested object with multiple searchable-json child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert single object with multiple objects with nested object with multiple searchable-json child to and from storage", async () => {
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
