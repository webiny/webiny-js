import { ListResponse } from "@webiny/api-graphql/responses.js";
import { ListErrorResponse } from "@webiny/api-graphql/responses.js";
import type { CmsEntryResolverFactory as ResolverFactory } from "~/types/index.js";
import type { CmsEntryListParams } from "~/types/index.js";
import { ListDeletedEntriesUseCase } from "~/features/contentEntry/ListEntries/index.js";

type ResolveListDeleted = ResolverFactory<any, CmsEntryListParams>;

export const resolveListDeleted: ResolveListDeleted =
    ({ model }) =>
    async (_, args: any, context) => {
        try {
            const result = await context.container
                .resolve(ListDeletedEntriesUseCase)
                .execute(model, args);
            if (result.isFail()) {
                throw result.error;
            }
            return new ListResponse(result.value.entries, result.value.meta);
        } catch (e) {
            return new ListErrorResponse(e);
        }
    };
