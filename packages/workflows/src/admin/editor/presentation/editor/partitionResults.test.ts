import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { partitionResults } from "./partitionResults.js";

describe("partitionResults", () => {
    it("keeps the successful values and reports a failure", () => {
        const results: Result<number, DomainError>[] = [
            Result.ok(1),
            Result.fail(new DomainError({ message: "down" })),
            Result.ok(3)
        ];

        expect(partitionResults(results)).toEqual({ values: [1, 3], failed: true });
        expect(partitionResults<number>([])).toEqual({ values: [], failed: false });
    });
});
