import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { BulkActionResult } from "./BulkActionResult.js";

const targets = [
    { id: "a", title: "Page A" },
    { id: "b", title: "Page B" },
    { id: "c", title: "Page C" }
];

const messages = { success: "Done." };

describe("BulkActionResult.fromOutcome", () => {
    it("matches each target to its item by id, whatever order the items come in", () => {
        const outcome = Result.ok([
            { id: "c", result: Result.ok("C") },
            { id: "a", result: Result.fail(new DomainError({ message: "A failed." })) },
            { id: "b", result: Result.ok("B") }
        ]);

        const rows = BulkActionResult.fromOutcome(targets, outcome, messages);

        expect(rows.map(row => [row.id, row.title, row.status, row.message])).toEqual([
            ["a", "Page A", "failure", "A failed."],
            ["b", "Page B", "success", "Done."],
            ["c", "Page C", "success", "Done."]
        ]);
    });

    it("shows a target the outcome has no item for as failed", () => {
        const outcome = Result.ok([
            { id: "a", result: Result.ok("A") },
            { id: "c", result: Result.ok("C") }
        ]);

        const rows = BulkActionResult.fromOutcome(targets, outcome, messages);

        expect(rows[1].id).toBe("b");
        expect(rows[1].status).toBe("failure");
        expect(rows[1].message).toBe(BulkActionResult.NO_RESULT);
    });

    it("shows every target as failed with the run's error when the whole run failed", () => {
        const error = new DomainError({ message: "Not authorized." });
        const outcome = Result.fail(error);

        const rows = BulkActionResult.fromOutcome(targets, outcome, messages);

        expect(rows.map(row => row.status)).toEqual(["failure", "failure", "failure"]);
        expect(rows.every(row => row.error === error)).toBe(true);
    });
});
