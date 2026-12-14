// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GatewayError } from "@webiny/app/errors/index.js";
import { requireEnvelopeData } from "./requireEnvelopeData.js";

const isBoolean = (data: boolean | null | undefined): data is boolean => typeof data === "boolean";

describe("requireEnvelopeData (R346)", () => {
    it("returns the envelope's data", async () => {
        const { data } = await requireEnvelopeData(async () => ({ data: [1, 2], error: null }));

        expect(data).toEqual([1, 2]);
    });

    it("returns a list envelope's meta next to its data", async () => {
        const result = await requireEnvelopeData(async () => ({
            data: [1, 2],
            meta: { cursor: "next", hasMoreItems: true, totalCount: 3 },
            error: null
        }));

        expect(result).toEqual({
            data: [1, 2],
            meta: { cursor: "next", hasMoreItems: true, totalCount: 3 }
        });
    });

    it("throws a GatewayError with the code, message and data of an error envelope", async () => {
        const promise = requireEnvelopeData(async () => ({
            data: null,
            error: {
                code: "Workflows/Workflow/Validation",
                message: "Step needs a title.",
                data: { stepId: "step-1", field: "title", workflowId: null, ruleId: "r-1" }
            }
        }));

        await expect(promise).rejects.toBeInstanceOf(GatewayError);
        await expect(promise).rejects.toMatchObject({
            code: "Workflows/Workflow/Validation",
            message: "Step needs a title.",
            data: { stepId: "step-1", field: "title", workflowId: null, ruleId: "r-1" }
        });
    });

    it("throws a GatewayError when the envelope has neither data nor error", async () => {
        const promise = requireEnvelopeData(async () => ({ data: null, error: null }));

        await expect(promise).rejects.toBeInstanceOf(GatewayError);
        await expect(promise).rejects.toMatchObject({
            code: DomainError.DEFAULT_CODE,
            message: "The request failed."
        });
    });

    it("throws what the call throws as a GatewayError with the default code", async () => {
        const promise = requireEnvelopeData(async () => {
            throw new Error("Network down.");
        });

        await expect(promise).rejects.toMatchObject({
            code: DomainError.DEFAULT_CODE,
            message: "Network down."
        });
    });

    it("accepts `false` as an answer when the caller says so", async () => {
        const { data } = await requireEnvelopeData(
            async () => ({ data: false, error: null }),
            isBoolean
        );

        expect(data).toBe(false);
    });
});
