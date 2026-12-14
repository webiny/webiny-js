import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/conditionErrors.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { listConditionErrors } from "./listConditionErrors.js";

const row = (key: string, unavailable: QueryRow["unavailable"]): QueryRow => ({
    key,
    fieldId: "title",
    operator: "contains",
    value: "a",
    filled: true,
    unavailable
});

describe("listConditionErrors", () => {
    it("words unavailable rows over their mapped errors and keeps the others", () => {
        const mapped: ConditionErrors = {
            rows: { r1: "Server says no.", r2: "Too long." },
            extra: "Bad folder.",
            block: null
        };
        const result = listConditionErrors(
            mapped,
            [row("r1", "operator"), row("r2", null)],
            createQueryFields()
        );

        expect(result).toEqual({
            rows: { r1: 'The condition "Title contains" is no longer allowed.', r2: "Too long." },
            extra: "Bad folder.",
            block: null
        });
    });

    it("names the area only for a block error", () => {
        const mapped: ConditionErrors = { rows: {}, extra: null, block: "Not allowed." };

        expect(listConditionErrors(mapped, [], []).block).toBe(
            "One of these conditions is no longer allowed. Check each condition."
        );
    });
});
