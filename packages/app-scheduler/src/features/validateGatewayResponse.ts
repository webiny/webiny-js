import type zod from "zod";
import { createZodError } from "@webiny/utils/createZodError.js";
import { GatewayError } from "@webiny/app/errors/index.js";

/**
 * Validates what the API answered with. A response that doesn't match the schema is a failure of
 * the gateway's source, so it throws a `GatewayError` with the validation error's code, message
 * and data.
 */
export const validateGatewayResponse = async <TSchema extends zod.ZodType>(
    schema: TSchema,
    value: unknown
): Promise<zod.infer<TSchema>> => {
    const validated = await schema.safeParseAsync(value);
    if (!validated.success) {
        const error = createZodError(validated.error);
        console.error(error);
        throw GatewayError.from(error);
    }
    return validated.data;
};
