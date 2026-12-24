import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { OperatorLabel } from "./OperatorLabel.js";

describe("OperatorLabel.of", () => {
    it("labels text and choice operators", () => {
        expect(OperatorLabel.of("text", "eq")).toBe("is");
        expect(OperatorLabel.of("text", "not")).toBe("is not");
        expect(OperatorLabel.of("choice", "in")).toBe("is any of");
        expect(OperatorLabel.of("choice", "not_in")).toBe("is none of");
        expect(OperatorLabel.of("text", "contains")).toBe("contains");
        expect(OperatorLabel.of("text", "not_contains")).toBe("does not contain");
        expect(OperatorLabel.of("text", "startsWith")).toBe("starts with");
        expect(OperatorLabel.of("text", "not_startsWith")).toBe("does not start with");
        expect(OperatorLabel.of("text", "empty")).toBe("is empty");
        expect(OperatorLabel.of("text", "not_empty")).toBe("is not empty");
    });

    it("labels number operators", () => {
        expect(OperatorLabel.of("number", "lt")).toBe("less than");
        expect(OperatorLabel.of("number", "lte")).toBe("at most");
        expect(OperatorLabel.of("number", "gt")).toBe("more than");
        expect(OperatorLabel.of("number", "gte")).toBe("at least");
        expect(OperatorLabel.of("number", "between")).toBe("between");
        expect(OperatorLabel.of("number", "not_between")).toBe("not between");
    });

    it("labels date operators, eq as an exact timestamp", () => {
        expect(OperatorLabel.of("date", "lt")).toBe("before");
        expect(OperatorLabel.of("date", "lte")).toBe("on or before");
        expect(OperatorLabel.of("date", "gt")).toBe("after");
        expect(OperatorLabel.of("date", "gte")).toBe("on or after");
        expect(OperatorLabel.of("date", "eq")).toBe("is exactly");
        expect(OperatorLabel.of("date", "not")).toBe("is not exactly");
        expect(OperatorLabel.of("date", "empty")).toBe("is empty");
    });

    it("labels date-only operators as days", () => {
        expect(OperatorLabel.of("dateOnly", "lt")).toBe("before");
        expect(OperatorLabel.of("dateOnly", "lte")).toBe("on or before");
        expect(OperatorLabel.of("dateOnly", "gt")).toBe("after");
        expect(OperatorLabel.of("dateOnly", "gte")).toBe("on or after");
        expect(OperatorLabel.of("dateOnly", "eq")).toBe("on");
        expect(OperatorLabel.of("dateOnly", "not")).toBe("not on");
        expect(OperatorLabel.of("dateOnly", "empty")).toBe("is empty");
    });

    it("shows an unknown operator as its key", () => {
        expect(OperatorLabel.of("text", "near")).toBe("near");
    });
});
