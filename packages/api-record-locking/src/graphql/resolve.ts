import { ErrorResponse } from "@webiny/api-graphql";
import { ListErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import type { IRecordLockingMeta } from "~/types.js";

export const resolve = async <T>(cb: () => Promise<T>): Promise<Response<T> | ErrorResponse> => {
    try {
        const result = await cb();
        return new Response<T>(result);
    } catch (ex) {
        return new ErrorResponse(ex);
    }
};

export interface IListResponse<T> {
    items: T[];
    meta: IRecordLockingMeta;
}

export const resolveList = async <T>(
    cb: () => Promise<IListResponse<T>>
): Promise<Response<T[]> | ErrorResponse> => {
    try {
        const { items, meta } = await cb();
        return new ListResponse(items, meta);
    } catch (ex) {
        return new ListErrorResponse(ex);
    }
};
