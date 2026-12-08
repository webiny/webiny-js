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
        timelines: [
            {
                dates: {
                    milestones: ["2026-02-06T10:30:00Z", "2026-02-06T14:00:00Z"]
                }
            },
            {
                dates: {
                    milestones: ["2026-02-07T09:00:00Z", "2026-02-07T16:30:00Z"]
                }
            },
            {
                dates: {
                    milestones: ["2026-02-08T08:15:00Z"]
                }
            }
        ]
    }
};
const convertedValue = {
    "object@profileId": {
        "object@timelinesId": [
            {
                "object@datesId": {
                    "datetime@milestonesId": ["2026-02-06T10:30:00Z", "2026-02-06T14:00:00Z"]
                }
            },
            {
                "object@datesId": {
                    "datetime@milestonesId": ["2026-02-07T09:00:00Z", "2026-02-07T16:30:00Z"]
                }
            },
            {
                "object@datesId": {
                    "datetime@milestonesId": ["2026-02-08T08:15:00Z"]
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
                        fieldId: "timelines",
                        type: "object",
                        list: true,
                        settings: {
                            fields: [
                                createModelField({
                                    fieldId: "dates",
                                    type: "object",
                                    list: false,
                                    settings: {
                                        fields: [
                                            createModelField({
                                                fieldId: "milestones",
                                                type: "datetime",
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

describe("object storage converter - single object with multiple objects with nested object with multiple datetime child", () => {
    let converters: IConvertersResponse;

    beforeEach(async () => {
        converters = await getConverters(model);
    });

    it("should convert single object with multiple objects with nested object with multiple datetime child to and from storage", async () => {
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
