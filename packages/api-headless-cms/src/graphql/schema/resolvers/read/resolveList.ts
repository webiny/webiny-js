import { ListResponse } from "@webiny/api-graphql/responses.js";
import { ListErrorResponse } from "@webiny/api-graphql/responses.js";
import type { CmsEntryResolverFactory as ResolverFactory } from "~/types/index.js";
import type { CmsEntryListParams } from "~/types/index.js";
import { ListPublishedEntriesUseCase } from "~/features/contentEntry/ListEntries/index.js";

type ResolveList = ResolverFactory<any, CmsEntryListParams>;

export const resolveList: ResolveList =
    ({ model }) =>
    async (_: any, args: CmsEntryListParams, context) => {
        try {
            const result = await context.container
                .resolve(ListPublishedEntriesUseCase)
                .execute(model, args);
            if (result.isFail()) {
                throw result.error;
            }
            return new ListResponse(result.value.entries, result.value.meta);
        } catch (e) {
            return new ListErrorResponse(e);
        }
    };
