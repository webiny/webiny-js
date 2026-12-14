import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { operatorLabel } from "./operatorLabels.js";

describe("operatorLabel", () => {
    it("labels text and choice operators", () => {
        expect(operatorLabel("text", "eq")).toBe("is");
        expect(operatorLabel("text", "not")).toBe("is not");
        expect(operatorLabel("choice", "in")).toBe("is any of");
        expect(operatorLabel("choice", "not_in")).toBe("is none of");
        expect(operatorLabel("text", "contains")).toBe("contains");
        expect(operatorLabel("text", "not_contains")).toBe("does not contain");
        expect(operatorLabel("text", "startsWith")).toBe("starts with");
        expect(operatorLabel("text", "not_startsWith")).toBe("does not start with");
        expect(operatorLabel("text", "empty")).toBe("is empty");
        expect(operatorLabel("text", "not_empty")).toBe("is not empty");
    });

    it("labels number operators", () => {
        expect(operatorLabel("number", "lt")).toBe("less than");
        expect(operatorLabel("number", "lte")).toBe("at most");
        expect(operatorLabel("number", "gt")).toBe("more than");
        expect(operatorLabel("number", "gte")).toBe("at least");
        expect(operatorLabel("number", "between")).toBe("between");
        expect(operatorLabel("number", "not_between")).toBe("not between");
    });

    it("labels date operators, eq as an exact timestamp", () => {
        expect(operatorLabel("date", "lt")).toBe("before");
        expect(operatorLabel("date", "lte")).toBe("on or before");
        expect(operatorLabel("date", "gt")).toBe("after");
        expect(operatorLabel("date", "gte")).toBe("on or after");
        expect(operatorLabel("date", "eq")).toBe("is exactly");
        expect(operatorLabel("date", "not")).toBe("is not exactly");
        expect(operatorLabel("date", "empty")).toBe("is empty");
    });

    it("labels date-only operators as days", () => {
        expect(operatorLabel("dateOnly", "lt")).toBe("before");
        expect(operatorLabel("dateOnly", "lte")).toBe("on or before");
        expect(operatorLabel("dateOnly", "gt")).toBe("after");
        expect(operatorLabel("dateOnly", "gte")).toBe("on or after");
        expect(operatorLabel("dateOnly", "eq")).toBe("on");
        expect(operatorLabel("dateOnly", "not")).toBe("not on");
        expect(operatorLabel("dateOnly", "empty")).toBe("is empty");
    });

    it("shows an unknown operator as its key", () => {
        expect(operatorLabel("text", "near")).toBe("near");
    });
});
