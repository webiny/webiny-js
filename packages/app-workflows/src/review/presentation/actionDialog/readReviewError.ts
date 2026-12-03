import { GatewayError } from "@webiny/app/errors/index.js";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

/*
 * What a failed review call failed with, as one `GatewayError`, so its code can be read with
 * `error.is(code)`. An answer of the API always carries a `code` (a failed `Result`'s error, a
 * `GatewayError`, and the `GraphQLOperationError` the workflows and Website Builder gateways
 * still throw); anything without one is a transport failure, which is `null`. The message and
 * the data are kept unchanged, an empty message included. Pure.
 */
export const readReviewError = (error: unknown): GatewayError | null => {
    if (!isRecord(error) || !("code" in error)) {
        return null;
    }

    return new GatewayError({
        code: typeof error.code === "string" ? error.code : null,
        message: typeof error.message === "string" ? error.message : "",
        data: isRecord(error.data) ? error.data : null
    });
};
