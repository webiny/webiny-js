import { z } from "zod";
import {
    WB_PAGE_LIST_DEFAULT_LIMIT,
    WB_PAGE_LIST_MAX_LIMIT,
    type PageListQuery,
    type PageListWhere
} from "./PageListQuery.js";
import { WB_PAGE_LIST_MAX_VALUE_LENGTH } from "./PageListMaxValueLength.js";

/** The top-level `where` is depth 1; nesting through `AND` / `OR` goes down to depth 3. */
const MAX_WHERE_DEPTH = 3;

const conditionValue = z.string().min(1).max(WB_PAGE_LIST_MAX_VALUE_LENGTH);

const createWhereSchema = (depth: number): z.ZodType<PageListWhere> => {
    const conditions = {
        path: conditionValue.optional(),
        path_startsWith: conditionValue.optional(),
        title: conditionValue.optional(),
        title_contains: conditionValue.optional(),
        folderId: conditionValue.optional()
    };

    const shape =
        depth < MAX_WHERE_DEPTH
            ? {
                  ...conditions,
                  AND: z
                      .array(createWhereSchema(depth + 1))
                      .min(1)
                      .optional(),
                  OR: z
                      .array(createWhereSchema(depth + 1))
                      .min(1)
                      .optional()
              }
            : conditions;

    return z.strictObject(shape).refine(where => Object.keys(where).length > 0, {
        message: "A condition object needs at least one key."
    });
};

export const pageListQuerySchema: z.ZodType<PageListQuery, unknown> = z.strictObject({
    where: createWhereSchema(1).optional(),
    sort: z
        .array(z.enum(["publishedOn_ASC", "publishedOn_DESC"]))
        .max(1)
        .default(["publishedOn_DESC"]),
    limit: z.number().int().min(1).max(WB_PAGE_LIST_MAX_LIMIT).default(WB_PAGE_LIST_DEFAULT_LIMIT)
});
