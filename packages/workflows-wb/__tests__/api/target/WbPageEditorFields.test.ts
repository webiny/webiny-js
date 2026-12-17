import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WbPageEditorFields } from "~/api/features/target/WbPageEditorFields.js";
import { type WbPageEditorSource } from "~/api/features/target/WbPageEditorFields.js";

describe("WbPageEditorFields.list", () => {
    const createSource = (properties: Record<string, unknown>): WbPageEditorSource => {
        return {
            properties: properties as WbPageEditorSource["properties"],
            location: { folderId: "root" },
            status: "draft",
            metadata: { notes: "n" },
            bindings: { a: { inputs: {} } },
            elements: {},
            extensions: undefined
        };
    };

    describe("fields", () => {
        it("lists the title, the other properties, the SEO scalars, the SEO rest and the page parts, in that order", () => {
            const fields = WbPageEditorFields.from(
                createSource({
                    title: "Home",
                    path: "/home",
                    language: "en",
                    seo: { title: "S", metaTags: [], noIndex: true },
                    social: { title: "T" }
                })
            ).list();

            expect(fields.map(item => [item.path, item.writable])).toEqual([
                ["properties.title", true],
                ["properties.path", false],
                ["properties.language", false],
                ["properties.social", false],
                ["properties.seo.title", true],
                ["properties.seo.description", true],
                ["properties.seo.canonicalUrl", true],
                ["properties.seo.noIndex", true],
                ["properties.seo.noFollow", true],
                ["properties.seo.metaTags", false],
                ["location", false],
                ["status", false],
                ["metadata", false],
                ["bindings", false],
                ["extensions", false],
                ["elements", false]
            ]);
        });

        it("gives labels, types and values of the writable rows, null for a missing one", () => {
            const fields = WbPageEditorFields.from(
                createSource({ title: "Home", seo: { title: "S", noIndex: true } })
            ).list();

            expect(fields.filter(item => item.writable)).toEqual([
                {
                    path: "properties.title",
                    label: "Page title",
                    type: "text",
                    value: "Home",
                    writable: true
                },
                {
                    path: "properties.seo.title",
                    label: "SEO title",
                    type: "text",
                    value: "S",
                    writable: true
                },
                {
                    path: "properties.seo.description",
                    label: "SEO description",
                    type: "long-text",
                    value: null,
                    writable: true
                },
                {
                    path: "properties.seo.canonicalUrl",
                    label: "SEO canonical URL",
                    type: "text",
                    value: null,
                    writable: true
                },
                {
                    path: "properties.seo.noIndex",
                    label: "SEO no index",
                    type: "boolean",
                    value: true,
                    writable: true
                },
                {
                    path: "properties.seo.noFollow",
                    label: "SEO no follow",
                    type: "boolean",
                    value: null,
                    writable: true
                }
            ]);
        });

        it("reads every other properties key as one read-only row with its whole value and type", () => {
            const fields = WbPageEditorFields.from(
                createSource({
                    title: "Home",
                    path: "/home",
                    count: 3,
                    flag: true,
                    tags: ["a"],
                    social: { title: "T" },
                    nothing: null
                })
            ).list();
            const byPath = Object.fromEntries(fields.map(item => [item.path, item]));

            expect(byPath["properties.path"]).toMatchObject({ type: "text", value: "/home" });
            expect(byPath["properties.count"]).toMatchObject({ type: "number", value: 3 });
            expect(byPath["properties.flag"]).toMatchObject({ type: "boolean", value: true });
            expect(byPath["properties.tags"]).toMatchObject({ type: "list", value: ["a"] });
            expect(byPath["properties.social"]).toMatchObject({
                type: "object",
                value: { title: "T" }
            });
            expect(byPath["properties.nothing"]).toMatchObject({ type: "null", value: null });
        });

        it("reads the rest of the SEO group as read-only rows and a non-object seo as missing", () => {
            const withRest = WbPageEditorFields.from(
                createSource({
                    title: "Home",
                    seo: { metaTags: [{ name: "a", content: "b" }], extra: 1 }
                })
            ).list();
            const withString = WbPageEditorFields.from(
                createSource({ title: "Home", seo: "broken" })
            ).list();

            expect(
                withRest.filter(item => item.path.startsWith("properties.seo.") && !item.writable)
            ).toEqual([
                {
                    path: "properties.seo.metaTags",
                    label: "properties.seo.metaTags",
                    type: "list",
                    value: [{ name: "a", content: "b" }],
                    writable: false
                },
                {
                    path: "properties.seo.extra",
                    label: "properties.seo.extra",
                    type: "number",
                    value: 1,
                    writable: false
                }
            ]);
            expect(withString.filter(item => item.writable).map(item => item.value)).toEqual([
                "Home",
                null,
                null,
                null,
                null,
                null
            ]);
        });

        it("skips a properties key that contains a dot, so it cannot shadow an allowlisted path", () => {
            const fields = WbPageEditorFields.from(
                createSource({ title: "Home", "seo.title": "shadow", seo: { title: "Real" } })
            ).list();

            expect(fields.filter(item => item.path === "properties.seo.title")).toEqual([
                expect.objectContaining({ value: "Real", writable: true })
            ]);
        });

        it("summarises the element tree instead of listing it", () => {
            const fields = WbPageEditorFields.from({
                ...createSource({ title: "Home" }),
                elements: {
                    root: { type: "Webiny/Element", id: "root", component: { name: "Webiny/Box" } },
                    a: { type: "Webiny/Element", id: "a", component: { name: "Webiny/Text" } },
                    b: { type: "Webiny/Element", id: "b", component: { name: "Webiny/Text" } },
                    c: { type: "Webiny/Element", id: "c" }
                }
            }).list();

            expect(fields.find(item => item.path === "elements")).toEqual({
                path: "elements",
                label: "elements",
                type: "object",
                value: { count: 4, components: { "Webiny/Box": 1, "Webiny/Text": 2, "(none)": 1 } },
                writable: false
            });
        });

        it("gives location, status, metadata and bindings whole and an absent extensions as null", () => {
            const fields = WbPageEditorFields.from(createSource({ title: "Home" })).list();
            const byPath = Object.fromEntries(fields.map(item => [item.path, item]));

            expect(byPath.location.value).toEqual({ folderId: "root" });
            expect(byPath.status.value).toBe("draft");
            expect(byPath.metadata.value).toEqual({ notes: "n" });
            expect(byPath.bindings.value).toEqual({ a: { inputs: {} } });
            expect(byPath.extensions.value).toBeNull();
        });
    });
});

describe("WbPageEditorFields.isValue and describe", () => {
    describe("isValue", () => {
        it.each([
            ["properties.title", "Home", true],
            ["properties.title", "", false],
            ["properties.title", "   ", false],
            ["properties.title", null, false],
            ["properties.title", 5, false],
            ["properties.seo.title", "S", true],
            ["properties.seo.title", "", true],
            ["properties.seo.title", null, true],
            ["properties.seo.title", 5, false],
            ["properties.seo.description", "D", true],
            ["properties.seo.description", ["D"], false],
            ["properties.seo.canonicalUrl", "/home", true],
            ["properties.seo.canonicalUrl", null, true],
            ["properties.seo.canonicalUrl", false, false],
            ["properties.seo.canonicalUrl", "/ok", true],
            ["properties.seo.canonicalUrl", "https://example.com/home", false],
            ["properties.seo.canonicalUrl", "javascript:alert(1)", false],
            ["properties.seo.canonicalUrl", "//evil.example.com", false],
            ["properties.seo.canonicalUrl", "home", false],
            ["properties.seo.canonicalUrl", "", false],
            ["properties.seo.noIndex", true, true],
            ["properties.seo.noIndex", false, true],
            ["properties.seo.noIndex", null, false],
            ["properties.seo.noIndex", "true", false],
            ["properties.seo.noFollow", true, true],
            ["properties.seo.noFollow", 1, false],
            ["properties.path", "/x", false],
            ["properties.language", "en", false],
            ["elements", {}, false]
        ])("%s accepts %j: %s", (path, value, expected) => {
            expect(WbPageEditorFields.isValue(path, value)).toBe(expected);
        });

        it("rejects undefined everywhere", () => {
            expect(WbPageEditorFields.isValue("properties.title", undefined)).toBe(false);
            expect(WbPageEditorFields.isValue("properties.seo.title", undefined)).toBe(false);
        });

        it("describes what each writable path expects", () => {
            expect(WbPageEditorFields.describe("properties.title")).toBe("a non-empty string");
            expect(WbPageEditorFields.describe("properties.seo.title")).toBe("a string or null");
            expect(WbPageEditorFields.describe("properties.seo.description")).toBe(
                "a string or null"
            );
            expect(WbPageEditorFields.describe("properties.seo.canonicalUrl")).toBe(
                "a pathname such as /path, or null"
            );
            expect(WbPageEditorFields.describe("properties.seo.noIndex")).toBe("true or false");
            expect(WbPageEditorFields.describe("properties.seo.noFollow")).toBe("true or false");
        });
    });
});

describe("WbPageEditorFields#toProperties", () => {
    const current = () => ({
        title: "Home",
        path: "/home",
        language: "en",
        tags: ["a"],
        social: { title: "T" },
        seo: {
            title: "S",
            description: "D",
            metaTags: [{ name: "robots", content: "all" }],
            noIndex: false
        }
    });

    const fieldsOf = (properties: Record<string, unknown>): WbPageEditorFields => {
        return WbPageEditorFields.from({
            properties: properties as WbPageEditorSource["properties"],
            location: { folderId: "root" },
            status: "draft",
            metadata: {},
            bindings: {},
            elements: {},
            extensions: undefined
        });
    };

    describe("properties", () => {
        it("sets the title and returns every other key unchanged (the FULL properties)", () => {
            expect(fieldsOf(current()).toProperties({ "properties.title": "New" })).toEqual({
                ...current(),
                title: "New"
            });
        });

        it("sets SEO scalars and keeps the other SEO keys, path, language and social", () => {
            const merged = fieldsOf(current()).toProperties({
                "properties.seo.title": "New S",
                "properties.seo.noIndex": true,
                "properties.seo.canonicalUrl": "/new"
            });

            expect(merged).toEqual({
                ...current(),
                seo: {
                    title: "New S",
                    description: "D",
                    metaTags: [{ name: "robots", content: "all" }],
                    noIndex: true,
                    canonicalUrl: "/new"
                }
            });
            expect(merged.path).toBe("/home");
            expect(merged.language).toBe("en");
        });

        it("writes the title and SEO keys together", () => {
            const merged = fieldsOf(current()).toProperties({
                "properties.title": "New",
                "properties.seo.description": "New D"
            });

            expect(merged).toMatchObject({
                title: "New",
                seo: { title: "S", description: "New D" }
            });
        });

        it("removes an SEO key written as null and leaves the rest", () => {
            const merged = fieldsOf(current()).toProperties({
                "properties.seo.description": null
            });

            expect(merged.seo).toEqual({
                title: "S",
                metaTags: [{ name: "robots", content: "all" }],
                noIndex: false
            });
        });

        it("creates seo when it is missing or not an object", () => {
            expect(
                fieldsOf({ title: "Home", path: "/home" }).toProperties({
                    "properties.seo.title": "S"
                })
            ).toEqual({ title: "Home", path: "/home", seo: { title: "S" } });
            expect(
                fieldsOf({ title: "Home", seo: "broken" }).toProperties({
                    "properties.seo.noFollow": true
                })
            ).toEqual({ title: "Home", seo: { noFollow: true } });
        });

        it("does not add seo when no SEO key is written", () => {
            expect(fieldsOf({ title: "Home" }).toProperties({ "properties.title": "New" })).toEqual(
                {
                    title: "New"
                }
            );
        });

        it("never mutates the current properties and copies the seo object it changes", () => {
            const values = current();
            const snapshot = JSON.parse(JSON.stringify(values));

            const merged = fieldsOf(values).toProperties({
                "properties.title": "New",
                "properties.seo.title": "New S"
            });

            expect(values).toEqual(snapshot);
            expect((merged.seo as object) === values.seo).toBe(false);
            expect(merged === (values as object)).toBe(false);
        });

        it("does not touch the prototype, for prototype keys in the current values or the updates", () => {
            const values = JSON.parse(
                '{ "title": "Home", "__proto__": { "polluted": true }, "seo": { "__proto__": { "polluted": true } } }'
            );
            const updates = JSON.parse(
                '{ "__proto__": { "polluted": true }, "properties.seo.title": "S" }'
            );

            const merged = fieldsOf(values).toProperties(updates);
            const seo = merged.seo as Record<string, unknown>;

            expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
            expect(Object.getPrototypeOf(seo)).toBe(Object.prototype);
            expect("polluted" in merged).toBe(false);
            expect("polluted" in seo).toBe(false);
            expect(seo.title).toBe("S");
            expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        });
    });
});
