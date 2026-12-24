import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { MAX_CONDITION_ROWS } from "~/admin/domain/listQuery/maxConditionRows.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { ConditionBuilderVm } from "./ConditionBuilderVm.js";
import type { ConditionBuilderVmInput } from "./ConditionBuilderVm.js";

const row = (key: string): QueryRow => ({
    key,
    fieldId: "title",
    operator: "eq",
    value: null,
    filled: false,
    unavailable: null
});

const rows = (count: number): QueryRow[] => {
    const result: QueryRow[] = [];
    for (let index = 0; index < count; index++) {
        result.push(row(`r${index}`));
    }
    return result;
};

const input = (overrides: Partial<ConditionBuilderVmInput>): ConditionBuilderVmInput => ({
    fields: createQueryFields(),
    rows: [],
    unfinished: [],
    errors: { rows: {}, extra: null, block: null },
    readOnly: false,
    ...overrides
});

describe("ConditionBuilderVm", () => {
    it("gives each row its place, error and unfinished flag", () => {
        const vm = ConditionBuilderVm.from(
            input({
                rows: [row("a"), row("b")],
                unfinished: ["b"],
                errors: { rows: { a: "Bad." }, extra: null, block: "Block." }
            })
        );
        const [first, second] = vm.rows;
        expect(first.label).toBe("Condition 1");
        expect(first.value?.validation).toEqual({ isValid: false, message: "Bad." });
        expect(first.rowError).toBe(true);
        expect(second.label).toBe("Condition 2");
        expect(second.value?.validation).toBeUndefined();
        expect(second.rowError).toBe(true);
        expect(vm.blockError).toBe("Block.");
    });

    it("allows adding under the cap when a field takes an operator", () => {
        const vm = ConditionBuilderVm.from(input({ rows: rows(1) }));
        expect(vm.addDisabled).toBe(false);
        expect(vm.capReason).toBeNull();
    });

    it("disables adding without a field that takes an operator, with no reason", () => {
        const vm = ConditionBuilderVm.from(
            input({ fields: createQueryFields().filter(field => field.id === "created") })
        );
        expect(vm.addDisabled).toBe(true);
        expect(vm.capReason).toBeNull();
    });

    it("gives the cap as the reason only when not read-only", () => {
        const full = ConditionBuilderVm.from(input({ rows: rows(MAX_CONDITION_ROWS) }));
        expect(full.addDisabled).toBe(true);
        expect(full.capReason).toBe(`A rule can have up to ${MAX_CONDITION_ROWS} conditions.`);

        const readOnly = ConditionBuilderVm.from(
            input({ rows: rows(MAX_CONDITION_ROWS), readOnly: true })
        );
        expect(readOnly.addDisabled).toBe(true);
        expect(readOnly.capReason).toBeNull();
    });

    it("disables adding while read-only under the cap", () => {
        const vm = ConditionBuilderVm.from(input({ readOnly: true }));
        expect(vm.addDisabled).toBe(true);
        expect(vm.capReason).toBeNull();
    });
});
