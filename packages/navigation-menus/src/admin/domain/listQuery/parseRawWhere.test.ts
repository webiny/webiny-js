import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { parseRawWhere } from "./parseRawWhere.js";

describe("parseRawWhere", () => {
    it("parses a JSON object", () => {
        expect(parseRawWhere('{ "AND": [{ "path_startsWith": "/blog" }] }')).toEqual({
            ok: true,
            where: { AND: [{ path_startsWith: "/blog" }] }
        });
    });

    it("clears where for an empty text", () => {
        expect(parseRawWhere("  \n")).toEqual({ ok: true, where: undefined });
    });

    it("refuses invalid JSON", () => {
        expect(parseRawWhere("{ path: ")).toEqual({ ok: false, error: "This is not valid JSON." });
    });

    it("refuses an array, null and a primitive", () => {
        const error = { ok: false, error: "Use a JSON object." };
        expect(parseRawWhere("[]")).toEqual(error);
        expect(parseRawWhere("null")).toEqual(error);
        expect(parseRawWhere("12")).toEqual(error);
    });
});
