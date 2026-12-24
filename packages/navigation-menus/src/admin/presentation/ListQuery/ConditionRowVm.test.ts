import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { ConditionRowVm } from "./ConditionRowVm.js";
import type { ConditionRowVmInput } from "./ConditionRowVm.js";

const row = (overrides: Partial<QueryRow>): QueryRow => ({
    key: "r1",
    fieldId: "active",
    operator: "eq",
    value: null,
    filled: false,
    unavailable: null,
    ...overrides
});

const input = (overrides: Partial<ConditionRowVmInput>): ConditionRowVmInput => ({
    index: 0,
    row: row({}),
    fields: createQueryFields(),
    error: null,
    unfinished: false,
    ...overrides
});

describe("ConditionRowVm", () => {
    it("names the row by its place", () => {
        const vm = ConditionRowVm.from(input({ index: 2 }));
        expect(vm.label).toBe("Condition 3");
        expect(vm.key).toBe("r1");
    });

    it("offers the fields that take an operator, plus an unknown row field", () => {
        const known = ConditionRowVm.from(input({}));
        const values = known.fieldOptions.map(option => option.value);
        expect(values).not.toContain("created");
        expect(values).toContain("active");

        const unknown = ConditionRowVm.from(input({ row: row({ fieldId: "gone" }) }));
        expect(unknown.fieldOptions.at(-1)).toEqual({
            label: "gone (not available)",
            value: "gone"
        });
    });

    it("adds the empty operators to a field that has them", () => {
        const vm = ConditionRowVm.from(input({}));
        expect(vm.operatorOptions).toEqual([
            { label: "is", value: "eq" },
            { label: "is not", value: "not" },
            { label: "is empty", value: "empty" },
            { label: "is not empty", value: "not_empty" }
        ]);
    });

    it("keeps an operator the field does not offer as not available", () => {
        const vm = ConditionRowVm.from(input({ row: row({ fieldId: "path", operator: "empty" }) }));
        expect(vm.operatorOptions.at(-1)).toEqual({
            label: "is empty (not available)",
            value: "empty"
        });
    });

    it("locks the operator and shows the stored value without a known field", () => {
        const vm = ConditionRowVm.from(
            input({ row: row({ fieldId: "gone", operator: "eq", value: "x" }) })
        );
        expect(vm.operatorLocked).toBe(true);
        expect(vm.value).toBeNull();
        expect(vm.storedValueText).toBe('"x"');
        expect(vm.operatorOptions).toEqual([{ label: "is (not available)", value: "eq" }]);
    });

    it("shows the error on the operator only when there is no value input", () => {
        const empty = ConditionRowVm.from(
            input({ row: row({ operator: "empty" }), error: "Not allowed." })
        );
        expect(empty.operatorValidation).toEqual({ isValid: false, message: "Not allowed." });
        expect(empty.rowError).toBe(false);

        const valued = ConditionRowVm.from(input({ error: "Not allowed." }));
        expect(valued.operatorValidation).toBeUndefined();
        expect(valued.rowError).toBe(true);
        expect(valued.value?.validation).toEqual({ isValid: false, message: "Not allowed." });
    });

    it("marks an unfinished row with a value input", () => {
        expect(ConditionRowVm.from(input({ unfinished: true })).rowError).toBe(true);
        expect(ConditionRowVm.from(input({})).rowError).toBe(false);
    });
});
