import { z } from "zod";
import type { PageListQuery } from "./PageListQuery.js";
import type { PageListWhere } from "./PageListQuery.js";

/** The shape a `wbPageList` node stores in `data`. */
export class PageListQuerySchema {
    static readonly DEFAULT_LIMIT = 10;
    static readonly MAX_LIMIT = 100;
    /** The longest value a page list condition may hold. */
    static readonly MAX_VALUE_LENGTH = 200;
    /** The top-level `where` is depth 1; nesting through `AND` / `OR` goes down to depth 3. */
    private static readonly MAX_WHERE_DEPTH = 3;

    private static readonly conditionValue = z
        .string()
        .min(1)
        .max(PageListQuerySchema.MAX_VALUE_LENGTH);

    static readonly schema: z.ZodType<PageListQuery, unknown> = z.strictObject({
        where: PageListQuerySchema.createWhereSchema(1).optional(),
        sort: z
            .array(z.enum(["publishedOn_ASC", "publishedOn_DESC"]))
            .max(1)
            .default(["publishedOn_DESC"]),
        limit: z
            .number()
            .int()
            .min(1)
            .max(PageListQuerySchema.MAX_LIMIT)
            .default(PageListQuerySchema.DEFAULT_LIMIT)
    });

    private static createWhereSchema(depth: number): z.ZodType<PageListWhere> {
        const conditionValue = PageListQuerySchema.conditionValue;
        const conditions = {
            path: conditionValue.optional(),
            path_startsWith: conditionValue.optional(),
            title: conditionValue.optional(),
            title_contains: conditionValue.optional(),
            folderId: conditionValue.optional()
        };

        let shape: z.ZodRawShape = conditions;
        if (depth < PageListQuerySchema.MAX_WHERE_DEPTH) {
            const nested = PageListQuerySchema.createWhereSchema(depth + 1);
            shape = {
                ...conditions,
                AND: z.array(nested).min(1).optional(),
                OR: z.array(nested).min(1).optional()
            };
        }

        return z.strictObject(shape).refine(where => Object.keys(where).length > 0, {
            message: "A condition object needs at least one key."
        });
    }
}
