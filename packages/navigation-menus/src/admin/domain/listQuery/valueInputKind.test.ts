import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryField } from "./QueryField.js";
import type { QueryFieldValueType } from "./QueryField.js";
import { valueInputKind } from "./valueInputKind.js";

const field = (valueType: QueryFieldValueType): QueryField => {
    return { id: "f", label: "F", valueType, operators: [], sortable: true };
};

describe("valueInputKind", () => {
    it.each(["eq", "not", "lt", "lte", "gt", "gte"])(
        "takes a date for the date-only %s",
        operator => {
            expect(valueInputKind(field("dateOnly"), operator)).toBe("date");
        }
    );

    it("takes a date and time for a date-time eq / not, a date for its ranges", () => {
        expect(valueInputKind(field("date"), "eq")).toBe("dateTime");
        expect(valueInputKind(field("date"), "not")).toBe("dateTime");
        expect(valueInputKind(field("date"), "lt")).toBe("date");
        expect(valueInputKind(field("date"), "gte")).toBe("date");
    });

    it("takes no value for is empty on a date-only field", () => {
        expect(valueInputKind(field("dateOnly"), "empty")).toBe("none");
    });
});
