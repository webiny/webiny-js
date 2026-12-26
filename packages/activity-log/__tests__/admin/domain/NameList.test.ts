import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NameList } from "~/admin/domain/NameList.js";

const list = (names: string[]): string => {
    return NameList.of(names).toString();
};

describe("NameList", () => {
    it("joins the way a person would", () => {
        expect(list(["A"])).toBe("A");
        expect(list(["A", "B"])).toBe("A and B");
        expect(list(["A", "B", "C"])).toBe("A, B and C");
    });

    it("counts the rest past three, so a busy revision keeps its header", () => {
        expect(list(["A", "B", "C", "D", "E"])).toBe("A, B and 3 others");
    });

    it("returns nothing for nobody", () => {
        expect(list([])).toBe("");
    });
});
