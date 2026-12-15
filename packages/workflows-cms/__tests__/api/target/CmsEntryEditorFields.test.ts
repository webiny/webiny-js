import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CmsEntryEditorFields } from "~/api/features/target/CmsEntryEditorFields.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";

describe("CmsEntryEditorFields.list", () => {
    const field = (overrides: Partial<CmsModelField> & Pick<CmsModelField, "fieldId" | "type">) => {
        return {
            id: overrides.fieldId,
            storageId: `${overrides.type}@${overrides.fieldId}`,
            label: overrides.fieldId.toUpperCase(),
            validation: [],
            listValidation: [],
            ...overrides
        } as CmsModelField;
    };

    const createModel = (fields: CmsModelField[]): Pick<CmsModel, "fields"> => {
        return { fields };
    };

    describe("fields", () => {
        it("marks only top-level scalar fields of the five writable types as writable", () => {
            const model = createModel([
                field({ fieldId: "a", type: "text" }),
                field({ fieldId: "b", type: "long-text" }),
                field({ fieldId: "c", type: "number" }),
                field({ fieldId: "d", type: "boolean" }),
                field({ fieldId: "e", type: "datetime" })
            ]);

            const fields = CmsEntryEditorFields.from(model, {
                a: "x",
                b: "y",
                c: 1,
                d: true,
                e: "2024-01-15"
            }).list();

            expect(fields).toEqual([
                { path: "a", label: "A", type: "text", value: "x", writable: true },
                { path: "b", label: "B", type: "long-text", value: "y", writable: true },
                { path: "c", label: "C", type: "number", value: 1, writable: true },
                { path: "d", label: "D", type: "boolean", value: true, writable: true },
                { path: "e", label: "E", type: "datetime", value: "2024-01-15", writable: true }
            ]);
        });

        it("reads dynamic zones, references, files, rich text and other types as read-only", () => {
            const model = createModel([
                field({ fieldId: "zone", type: "dynamicZone" }),
                field({ fieldId: "ref", type: "ref" }),
                field({ fieldId: "file", type: "file" }),
                field({ fieldId: "body", type: "rich-text" }),
                field({ fieldId: "custom", type: "customPluginType" })
            ]);

            const fields = CmsEntryEditorFields.from(model, {
                zone: { _templateId: "t1" },
                ref: { id: "r1", entryId: "r1", modelId: "author" },
                file: "https://files/a.png",
                body: [{ type: "p" }],
                custom: "x"
            }).list();

            expect(fields.map(item => [item.path, item.type, item.writable])).toEqual([
                ["zone", "dynamicZone", false],
                ["ref", "ref", false],
                ["file", "file", false],
                ["body", "rich-text", false],
                ["custom", "customPluginType", false]
            ]);
            expect(fields[0].value).toEqual({ _templateId: "t1" });
        });

        it("gives a missing value as null", () => {
            const fields = CmsEntryEditorFields.from(
                createModel([field({ fieldId: "a", type: "text" })]),
                {}
            ).list();

            expect(fields).toEqual([
                { path: "a", label: "A", type: "text", value: null, writable: true }
            ]);
        });

        it("flattens nested objects to dotted paths, recursively, with writable leaves", () => {
            const model = createModel([
                field({
                    fieldId: "address",
                    type: "object",
                    settings: {
                        fields: [
                            field({ fieldId: "street", type: "text" }),
                            field({
                                fieldId: "location",
                                type: "object",
                                settings: {
                                    fields: [
                                        field({ fieldId: "label", type: "text" }),
                                        field({ fieldId: "photo", type: "file" })
                                    ]
                                }
                            })
                        ]
                    }
                })
            ]);

            const fields = CmsEntryEditorFields.from(model, {
                address: { street: "Main", location: { label: "Home", photo: "p.png" } }
            }).list();

            expect(fields.map(item => [item.path, item.value, item.writable])).toEqual([
                ["address.street", "Main", true],
                ["address.location.label", "Home", true],
                ["address.location.photo", "p.png", false]
            ]);
        });

        it("reads the children of an object whose value is missing as null", () => {
            const model = createModel([
                field({
                    fieldId: "address",
                    type: "object",
                    settings: { fields: [field({ fieldId: "street", type: "text" })] }
                })
            ]);

            expect(CmsEntryEditorFields.from(model, { address: null }).list()).toEqual([
                {
                    path: "address.street",
                    label: "STREET",
                    type: "text",
                    value: null,
                    writable: true
                }
            ]);
            expect(CmsEntryEditorFields.from(model, {}).list()).toEqual([
                {
                    path: "address.street",
                    label: "STREET",
                    type: "text",
                    value: null,
                    writable: true
                }
            ]);
        });

        it("reads a multiple-values field as one read-only row and never descends into a list object", () => {
            const model = createModel([
                field({ fieldId: "tags", type: "text", list: true }),
                field({
                    fieldId: "contacts",
                    type: "object",
                    list: true,
                    settings: { fields: [field({ fieldId: "email", type: "text" })] }
                })
            ]);

            const fields = CmsEntryEditorFields.from(model, {
                tags: ["a"],
                contacts: [{ email: "a@b.c" }]
            }).list();

            expect(fields).toEqual([
                { path: "tags", label: "TAGS", type: "text", value: ["a"], writable: false },
                {
                    path: "contacts",
                    label: "CONTACTS",
                    type: "object",
                    value: [{ email: "a@b.c" }],
                    writable: false
                }
            ]);
        });

        it("reads an object without child definitions as one read-only row", () => {
            const model = createModel([field({ fieldId: "blob", type: "object" })]);

            expect(CmsEntryEditorFields.from(model, { blob: { x: 1 } }).list()).toEqual([
                { path: "blob", label: "BLOB", type: "object", value: { x: 1 }, writable: false }
            ]);
        });

        describe("datetime values", () => {
            const read = (
                settings: Record<string, unknown> | undefined,
                value: unknown,
                list = false
            ) => {
                const model = createModel([
                    field({ fieldId: "d", type: "datetime", settings, list })
                ]);
                return CmsEntryEditorFields.from(model, { d: value as never }).list()[0].value;
            };
            const date = new Date("2024-01-15T10:30:00.000Z");

            it("gives a date as YYYY-MM-DD", () => {
                expect(read({ type: "date" }, date)).toBe("2024-01-15");
            });

            it("gives dateTimeWithoutTimezone and an unset type as an ISO string", () => {
                expect(read({ type: "dateTimeWithoutTimezone" }, date)).toBe(
                    "2024-01-15T10:30:00.000Z"
                );
                expect(read(undefined, date)).toBe("2024-01-15T10:30:00.000Z");
            });

            it("leaves time, dateTimeWithTimezone and strings unchanged", () => {
                expect(read({ type: "time" }, "10:30:00")).toBe("10:30:00");
                expect(read({ type: "dateTimeWithTimezone" }, "2024-01-15T10:30:00+02:00")).toBe(
                    "2024-01-15T10:30:00+02:00"
                );
                expect(read({ type: "date" }, "2024-01-15")).toBe("2024-01-15");
            });

            it("gives an invalid Date and a missing value as null", () => {
                expect(read({ type: "date" }, new Date("nope"))).toBeNull();
                expect(read({ type: "date" }, null)).toBeNull();
                expect(read({ type: "date" }, undefined)).toBeNull();
            });

            it("normalises each item of a list", () => {
                expect(
                    read({ type: "date" }, [date, "2024-02-01", new Date("nope")], true)
                ).toEqual(["2024-01-15", "2024-02-01", null]);
            });
        });
    });
});

describe("CmsEntryEditorFields.isValue and describe", () => {
    describe("isValue", () => {
        it.each([
            ["text", "a", true],
            ["text", "", true],
            ["text", 1, false],
            ["text", true, false],
            ["text", ["a"], false],
            ["long-text", "a long text", true],
            ["long-text", {}, false],
            ["number", 3, true],
            ["number", 0, true],
            ["number", -1.5, true],
            ["number", "3", false],
            ["number", Number.NaN, false],
            ["number", Number.POSITIVE_INFINITY, false],
            ["boolean", true, true],
            ["boolean", false, true],
            ["boolean", "true", false],
            ["boolean", 1, false],
            ["datetime", "2024-01-15T10:00:00", true],
            ["datetime", 1705312800000, false],
            ["ref", "x", false],
            ["file", "x", false]
        ])("%s accepts %j: %s", (type, value, expected) => {
            expect(CmsEntryEditorFields.isValue(type, value)).toBe(expected);
        });

        it("accepts null for every writable type, so a required validator decides", () => {
            for (const type of ["text", "long-text", "number", "boolean", "datetime"]) {
                expect(CmsEntryEditorFields.isValue(type, null)).toBe(true);
            }
        });

        it("rejects undefined", () => {
            expect(CmsEntryEditorFields.isValue("text", undefined)).toBe(false);
        });

        it("describes what each writable type expects", () => {
            expect(CmsEntryEditorFields.describe("text")).toBe("a string");
            expect(CmsEntryEditorFields.describe("long-text")).toBe("a string");
            expect(CmsEntryEditorFields.describe("number")).toBe("a number");
            expect(CmsEntryEditorFields.describe("boolean")).toBe("true or false");
            expect(CmsEntryEditorFields.describe("datetime")).toBe("a date or time string");
        });
    });
});

describe("CmsEntryEditorFields#patch", () => {
    const current = () => ({
        name: "Ann",
        age: 30,
        address: { street: "Main", zip: 1000, location: { label: "Home", floor: 2 } },
        tags: ["a"]
    });

    describe("patch", () => {
        it("patches a top-level key and leaves the others out", () => {
            expect(
                CmsEntryEditorFields.from({ fields: [] }, current()).patch({ name: "Bob" })
            ).toEqual({
                name: "Bob"
            });
        });

        it("keeps the siblings of a nested key", () => {
            expect(
                CmsEntryEditorFields.from({ fields: [] }, current()).patch({
                    "address.street": "Elm"
                })
            ).toEqual({
                address: { street: "Elm", zip: 1000, location: { label: "Home", floor: 2 } }
            });
        });

        it("keeps the siblings of a deeply nested key at every level", () => {
            expect(
                CmsEntryEditorFields.from({ fields: [] }, current()).patch({
                    "address.location.label": "Work"
                })
            ).toEqual({
                address: { street: "Main", zip: 1000, location: { label: "Work", floor: 2 } }
            });
        });

        it("merges several paths of the same object into one object", () => {
            const patch = CmsEntryEditorFields.from({ fields: [] }, current()).patch({
                "address.street": "Elm",
                "address.location.label": "Work",
                "address.zip": 2000,
                age: 31
            });

            expect(patch).toEqual({
                address: { street: "Elm", zip: 2000, location: { label: "Work", floor: 2 } },
                age: 31
            });
        });

        it("creates an object that is null or missing", () => {
            expect(
                CmsEntryEditorFields.from({ fields: [] }, { address: null }).patch({
                    "address.street": "Elm"
                })
            ).toEqual({
                address: { street: "Elm" }
            });
            expect(
                CmsEntryEditorFields.from({ fields: [] }, {}).patch({
                    "address.location.label": "Work"
                })
            ).toEqual({
                address: { location: { label: "Work" } }
            });
        });

        it("writes null as a value", () => {
            expect(
                CmsEntryEditorFields.from({ fields: [] }, current()).patch({ "address.zip": null })
            ).toMatchObject({
                address: { zip: null, street: "Main" }
            });
        });

        it("never mutates the current values and copies every object it changes", () => {
            const values = current();
            const snapshot = JSON.parse(JSON.stringify(values));

            const patch = CmsEntryEditorFields.from({ fields: [] }, values).patch({
                "address.location.label": "Work"
            });

            expect(values).toEqual(snapshot);
            expect((patch.address as object) === values.address).toBe(false);
            expect(
                ((patch.address as Record<string, unknown>).location as object) ===
                    values.address.location
            ).toBe(false);
        });

        it("does not touch the prototype", () => {
            const patch = CmsEntryEditorFields.from({ fields: [] }, {}).patch({ name: "Ann" });

            expect(Object.getPrototypeOf(patch)).toBe(Object.prototype);
            expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        });
    });
});

describe("CmsEntryEditorFields.safeValidationMessage", () => {
    const model = {
        fields: [
            {
                id: "age",
                storageId: "number@age",
                fieldId: "age",
                type: "number",
                label: "Age",
                validation: [
                    { name: "gte", message: "Age must be 0 or more.", settings: { value: 0 } }
                ],
                listValidation: []
            },
            {
                id: "tags",
                storageId: "text@tags",
                fieldId: "tags",
                type: "text",
                label: "Tags",
                list: true,
                validation: [],
                listValidation: [{ name: "minLength", message: "Add at least one tag." }]
            },
            {
                id: "address",
                storageId: "object@address",
                fieldId: "address",
                type: "object",
                label: "Address",
                validation: [],
                listValidation: [],
                settings: {
                    fields: [
                        {
                            id: "zip",
                            storageId: "number@zip",
                            fieldId: "zip",
                            type: "number",
                            label: "Zip",
                            validation: [{ name: "required", message: "Zip is required." }],
                            listValidation: []
                        }
                    ]
                }
            }
        ] as CmsModelField[]
    } as Pick<CmsModel, "fields">;

    describe("messages", () => {
        it("forwards a message the field's own validator configured", () => {
            expect(
                CmsEntryEditorFields.safeValidationMessage(model, ["age"], "Age must be 0 or more.")
            ).toBe("Age must be 0 or more.");
        });

        it("forwards a configured list validation message and a nested field's message", () => {
            expect(
                CmsEntryEditorFields.safeValidationMessage(model, ["tags"], "Add at least one tag.")
            ).toBe("Add at least one tag.");
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["address", "zip"],
                    "Zip is required."
                )
            ).toBe("Zip is required.");
        });

        it("forwards the fixed datetime format and predefined value texts of the CMS", () => {
            const datetime =
                'Invalid dateTime format for field "joinedOn". Expected ISO 8601 dateTime.';
            const predefined = "Value sent does not match any of the available predefined values.";

            expect(CmsEntryEditorFields.safeValidationMessage(model, ["joinedOn"], datetime)).toBe(
                datetime
            );
            expect(CmsEntryEditorFields.safeValidationMessage(model, ["age"], predefined)).toBe(
                predefined
            );
        });

        it("hides a raw thrown message and an unregistered validator text", () => {
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["age"],
                    "connect ECONNREFUSED 10.0.0.5:9200"
                )
            ).toBeNull();
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["age"],
                    'There are no "gte" validators defined.'
                )
            ).toBeNull();
        });

        it("hides another field's configured message and anything for an unknown path", () => {
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["address", "zip"],
                    "Age must be 0 or more."
                )
            ).toBeNull();
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["nope"],
                    "Age must be 0 or more."
                )
            ).toBeNull();
            expect(
                CmsEntryEditorFields.safeValidationMessage(
                    model,
                    ["tags", "0", "x"],
                    "Add at least one tag."
                )
            ).toBeNull();
        });

        it("hides an error that is not a string", () => {
            expect(
                CmsEntryEditorFields.safeValidationMessage(model, ["age"], undefined)
            ).toBeNull();
            expect(
                CmsEntryEditorFields.safeValidationMessage(model, ["age"], { message: "x" })
            ).toBeNull();
        });
    });
});
