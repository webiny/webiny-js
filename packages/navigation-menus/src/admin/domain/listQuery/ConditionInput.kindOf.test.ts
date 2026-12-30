import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryField } from "./QueryField.js";
import type { QueryFieldValueType } from "./QueryField.js";
import { ConditionInput } from "./ConditionInput.js";

const field = (valueType: QueryFieldValueType): QueryField => {
    return { id: "f", label: "F", valueType, operators: [], sortable: true };
};

describe("ConditionInput.kindOf", () => {
    it.each(["eq", "not", "lt", "lte", "gt", "gte"])(
        "takes a date for the date-only %s",
        operator => {
            expect(ConditionInput.kindOf(field("dateOnly"), operator)).toBe("date");
        }
    );

    it("takes a date and time for a date-time eq / not, a date for its ranges", () => {
        expect(ConditionInput.kindOf(field("date"), "eq")).toBe("dateTime");
        expect(ConditionInput.kindOf(field("date"), "not")).toBe("dateTime");
        expect(ConditionInput.kindOf(field("date"), "lt")).toBe("date");
        expect(ConditionInput.kindOf(field("date"), "gte")).toBe("date");
    });

    it("takes no value for is empty on a date-only field", () => {
        expect(ConditionInput.kindOf(field("dateOnly"), "empty")).toBe("none");
    });
});
