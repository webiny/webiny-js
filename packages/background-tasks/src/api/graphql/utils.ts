import { ErrorResponse } from "@webiny/api-graphql";
import { ListErrorResponse } from "@webiny/api-graphql";
import { ListResponse } from "@webiny/api-graphql";
import { Response } from "@webiny/api-graphql";
import type { CmsEntryMeta } from "@webiny/api-headless-cms/types/index.js";

export const emptyResolver = () => ({});

interface ResolveCallable<T = any> {
    (): Promise<T>;
}

export const resolve = async <T = any>(fn: ResolveCallable<T>) => {
    try {
        return new Response(await fn());
    } catch (ex) {
        return new ErrorResponse(ex);
    }
};

interface IListResult {
    items: any[];
    meta: CmsEntryMeta;
}

export const resolveList = async (fn: ResolveCallable) => {
    try {
        const result = (await fn()) as IListResult;
        return new ListResponse(result.items, result.meta);
    } catch (ex) {
        return new ListErrorResponse(ex);
    }
};
