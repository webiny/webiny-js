import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RawWhere } from "./RawWhere.js";

describe("RawWhere.parse", () => {
    it("parses a JSON object", () => {
        expect(RawWhere.parse('{ "AND": [{ "path_startsWith": "/blog" }] }')).toEqual({
            ok: true,
            where: { AND: [{ path_startsWith: "/blog" }] }
        });
    });

    it("clears where for an empty text", () => {
        expect(RawWhere.parse("  \n")).toEqual({ ok: true, where: undefined });
    });

    it("refuses invalid JSON", () => {
        expect(RawWhere.parse("{ path: ")).toEqual({ ok: false, error: "This is not valid JSON." });
    });

    it("refuses an array, null and a primitive", () => {
        const error = { ok: false, error: "Use a JSON object." };
        expect(RawWhere.parse("[]")).toEqual(error);
        expect(RawWhere.parse("null")).toEqual(error);
        expect(RawWhere.parse("12")).toEqual(error);
    });
});
