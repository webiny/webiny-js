import { ErrorResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";

export const resolve = async (fn: () => Promise<any>) => {
    try {
        return new Response(await fn());
    } catch (e) {
        return new ErrorResponse(e);
    }
};
