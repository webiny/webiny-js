import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { UrlTemplate } from "~/api/contracts/index.js";

describe("UrlTemplate.validate", () => {
    it("accepts a valid template and lists placeholders", () => {
        const result = UrlTemplate.validate(
            "/news/{entry.firstPublishedOn:date:YYYY}/{entry.firstPublishedOn:date:MM}/{entry.values.slug}"
        );
        expect(result.errors).toEqual([]);
        expect(result.placeholders).toHaveLength(3);
        expect(result.placeholders[0].format).toBe("YYYY");
    });

    it.each([
        "/a/{slug",
        "/a/}",
        "/a/{}",
        "/a/{x:date:YYYYY}",
        "/a/{x:upper}",
        "/a b/{x}",
        "x".repeat(501)
    ])("reports one error for %s", template => {
        expect(UrlTemplate.validate(template).errors).toHaveLength(1);
    });

    it("accepts a format without separators", () => {
        expect(UrlTemplate.validate("/a/{x:date:YYYYMM}").errors).toEqual([]);
    });

    it("checks text keys", () => {
        const keys = [{ name: "modelId", kind: "text" as const }];
        expect(UrlTemplate.validate("/m/{modelId:date}", { keys }).errors).toHaveLength(1);
        expect(UrlTemplate.validate("/m/{language}", { keys }).errors).toHaveLength(1);
        expect(
            UrlTemplate.validate("/m/{language}", { keys, allowUnknownKeys: true }).errors
        ).toEqual([]);
        expect(UrlTemplate.validate("/m/{modelId}", { keys }).warnings).toEqual([]);
    });

    it("requires :date on date keys", () => {
        const keys = [{ name: "d", kind: "date" as const }];
        expect(UrlTemplate.validate("/n/{d}", { keys }).errors).toHaveLength(1);
    });

    it("computes warnings", () => {
        const keys = [
            {
                name: "entry.lastPublishedOn",
                kind: "date" as const,
                warning: { code: "lastPublishedOn", message: "The URL changes on every republish." }
            },
            { name: "entry.id", kind: "text" as const, uniquePerEntry: true }
        ];
        const first = UrlTemplate.validate("/n/{entry.lastPublishedOn:date}", {
            keys,
            requireUniqueKey: true
        });
        expect(first.warnings.map(w => w.code)).toEqual(["lastPublishedOn", "noUniquePlaceholder"]);
        expect(
            UrlTemplate.validate("/n/{entry.id}", { keys, requireUniqueKey: true }).warnings
        ).toEqual([]);
    });

    it("does not warn about uniqueness when an unknown key is used", () => {
        const result = UrlTemplate.validate("/blog/{entry.values.slug}", {
            keys: [{ name: "entry.id", kind: "text", uniquePerEntry: true }],
            allowUnknownKeys: true,
            requireUniqueKey: true
        });
        expect(result.warnings).toEqual([]);
    });
});

describe("UrlTemplate.render", () => {
    it("renders dates and encodes text", () => {
        expect(
            UrlTemplate.render("/news/{d:date:YYYY}/{d:date:MM}/{slug}", {
                d: "2026-01-05T23:30:00.000Z",
                slug: "a b/c"
            })
        ).toEqual({ url: "/news/2026/01/a%20b%2Fc" });
    });

    it("renders Date objects and formats", () => {
        const d = new Date("2026-03-04T05:06:07Z");
        expect(UrlTemplate.render("/n/{d:date}", { d })).toEqual({ url: "/n/2026-03-04" });
        expect(UrlTemplate.render("{d:date:YYYY.MM.DD_HH}", { d })).toEqual({
            url: "2026.03.04_05"
        });
    });

    it("reports missing values", () => {
        const expected = { reason: "missingValue", key: "slug" };
        expect(UrlTemplate.render("/n/{slug}", { slug: " " })).toEqual(expected);
        expect(UrlTemplate.render("/n/{slug}", {})).toEqual(expected);
        expect(UrlTemplate.render("/n/{constructor}", {})).toEqual({
            reason: "missingValue",
            key: "constructor"
        });
    });

    it("reads a zoneless date-time as UTC", () => {
        expect(UrlTemplate.render("/n/{d:date:HH}", { d: "2026-01-05T23:30:00" })).toEqual({
            url: "/n/23"
        });
    });

    it.each(["soon", "March 4, 2026", "2026-02-31", new Date("x")])(
        "reports invalid date %s",
        d => {
            expect(UrlTemplate.render("/n/{d:date}", { d })).toEqual({
                reason: "invalidDate",
                key: "d"
            });
        }
    );

    it.each(["a\uD800", "..", "."])("reports invalid text value %s", slug => {
        expect(UrlTemplate.render("/n/{slug}", { slug })).toEqual({
            reason: "invalidValue",
            key: "slug"
        });
    });

    it("renders a dotted text value", () => {
        expect(UrlTemplate.render("/n/{slug}", { slug: "a.b" })).toEqual({ url: "/n/a.b" });
    });

    it("reports an invalid template", () => {
        expect(UrlTemplate.render("/n/{slug", { slug: "a" })).toEqual({
            reason: "invalidTemplate"
        });
    });
});
