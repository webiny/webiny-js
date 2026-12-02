import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { getOperationNames } from "~/presentation/Playground/graphqlOperations.js";
import { getOperationNameAtOffset } from "~/presentation/Playground/graphqlOperations.js";

const multiple = `query First {
  a
}

mutation Second {
  b
}

query Third {
  c
}`;

describe("getOperationNames", () => {
    it("should return names of all named operations", () => {
        expect(getOperationNames(multiple)).toEqual(["First", "Second", "Third"]);
    });

    it("should skip anonymous operations and fragments", () => {
        expect(getOperationNames("{ a }")).toEqual([]);
        expect(getOperationNames("query A { ...F } fragment F on Query { a }")).toEqual(["A"]);
    });

    it("should return an empty list for an invalid query", () => {
        expect(getOperationNames("query First {")).toEqual([]);
    });
});

describe("getOperationNameAtOffset", () => {
    it("should return the operation that contains the offset", () => {
        expect(getOperationNameAtOffset(multiple, multiple.indexOf("  a"))).toBe("First");
        expect(getOperationNameAtOffset(multiple, multiple.indexOf("  b"))).toBe("Second");
        expect(getOperationNameAtOffset(multiple, multiple.indexOf("  c"))).toBe("Third");
    });

    it("should return the preceding operation for an offset between operations", () => {
        const between = multiple.indexOf("mutation") - 1;
        expect(getOperationNameAtOffset(multiple, between)).toBe("First");
    });

    it("should return undefined for a single operation", () => {
        expect(getOperationNameAtOffset("query Only { a }", 3)).toBeUndefined();
    });

    it("should return undefined for an invalid query", () => {
        expect(getOperationNameAtOffset("query A { a } query B {", 3)).toBeUndefined();
    });
});
