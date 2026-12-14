import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { listLimitError } from "./listLimitError.js";

describe("listLimitError", () => {
    it("words a limit over the maximum, the changed sentence only for the stored limit", () => {
        const errors = { limit: "Too big." };
        expect(listLimitError({ limit: 250, maxLimit: 100, initLimit: 250, errors })).toBe(
            "Use 100 or less. The maximum changed after this rule was saved."
        );
        expect(listLimitError({ limit: 300, maxLimit: 100, initLimit: 250, errors })).toBe(
            "Use 100 or less."
        );
    });

    it("is the prop error otherwise, also before the maximum is known", () => {
        const errors = { limit: "Too big." };
        expect(listLimitError({ limit: 50, maxLimit: 100, initLimit: 50, errors })).toBe(
            "Too big."
        );
        expect(listLimitError({ limit: 250, maxLimit: 0, initLimit: 250, errors })).toBe(
            "Too big."
        );
        expect(listLimitError({ limit: 50, maxLimit: 100, initLimit: 50, errors: {} })).toBeNull();
    });
});
