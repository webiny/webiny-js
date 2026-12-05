import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GatewayError } from "~/errors/GatewayError.js";
import { unwrapGraphQLResponse } from "../unwrapGraphQLResponse.js";

async function captureError(promise: Promise<unknown>): Promise<GatewayError> {
    try {
        await promise;
    } catch (error) {
        return error as GatewayError;
    }
    throw new Error("Expected the call to throw.");
}

describe("unwrapGraphQLResponse", () => {
    it("rethrows a GatewayError the callback throws as the same instance", async () => {
        const thrown = new GatewayError({
            code: "Custom/Code",
            message: "Already a gateway error."
        });

        const error = await captureError(
            unwrapGraphQLResponse(async () => {
                throw thrown;
            })
        );

        expect(error).toBe(thrown);
    });

    it("turns a thrown `{ code, message }` (status not 200) into a GatewayError", async () => {
        const error = await captureError(
            unwrapGraphQLResponse(async () => {
                throw { code: "Tenancy/Maintenance", message: "Under maintenance." };
            })
        );

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Tenancy/Maintenance");
        expect(error.message).toBe("Under maintenance.");
    });

    it("turns GraphQL errors carried as the cause into a GatewayError with their code", async () => {
        const errors = [
            { message: "Field is not allowed.", extensions: { code: "Security/NotAuthorized" } },
            { message: "Second error." }
        ];

        const error = await captureError(
            unwrapGraphQLResponse(async () => {
                throw new Error("GraphQL errors", { cause: errors });
            })
        );

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Security/NotAuthorized");
        expect(error.message).toBe("Field is not allowed.");
        expect(error.data).toEqual({ errors });
    });

    it("uses the default code when the first GraphQL error has no `extensions.code`", async () => {
        const errors = [{ message: "Cannot query field." }];

        const error = await captureError(
            unwrapGraphQLResponse(async () => {
                throw new Error("GraphQL errors", { cause: errors });
            })
        );

        expect(error.code).toBe("Core/Error/Unknown");
        expect(error.message).toBe("Cannot query field.");
        expect(error.data).toEqual({ errors });
    });

    it("turns a plain Error into a GatewayError with the default code and the original message", async () => {
        const error = await captureError(
            unwrapGraphQLResponse(async () => {
                throw new Error("Network error: Failed to fetch");
            })
        );

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Core/Error/Unknown");
        expect(error.message).toBe("Network error: Failed to fetch");
        expect(error.data).toBeUndefined();
    });

    it("turns an error envelope into a GatewayError with exactly its code, message and data", async () => {
        const issues = [
            {
                validatorId: "forthQuote",
                code: "FORTH_QUOTE_NOT_READY",
                details: ["Please select a Plan."]
            }
        ];

        const error = await captureError(
            unwrapGraphQLResponse(async () => ({
                data: null,
                error: {
                    code: "PUBLISH_VALIDATION_FAILED",
                    message: "Publish validation failed.",
                    data: { issues }
                }
            }))
        );

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("PUBLISH_VALIDATION_FAILED");
        expect(error.message).toBe("Publish validation failed.");
        expect(error.data).toEqual({ issues });
        expect(error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
    });

    it("returns the envelope's data", async () => {
        const data = await unwrapGraphQLResponse(async () => ({
            data: { id: "folder-1" },
            error: null
        }));

        expect(data).toEqual({ id: "folder-1" });
    });

    it("returns `null` data as it is", async () => {
        const data = await unwrapGraphQLResponse<{ id: string } | null>(async () => ({
            data: null,
            error: null
        }));

        expect(data).toBeNull();
    });
});
