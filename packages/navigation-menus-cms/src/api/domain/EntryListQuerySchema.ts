import { z } from "zod";
import type { EntryListQuery } from "./EntryListQuery.js";
import type { EntryListWhere } from "./EntryListQuery.js";

/** The longest string value a condition may hold. */
const MAX_VALUE_LENGTH = 200;
const MAX_ARRAY_LENGTH = 50;

/** The most conditions in one `AND` / `OR` list and the most keys in one condition object. */
const MAX_CONDITIONS = 50;

/** The top-level `where` is depth 1; nesting through `AND` / `OR` goes down to depth 3. */
const MAX_WHERE_DEPTH = 3;

const scalar = z.union([z.string().max(MAX_VALUE_LENGTH), z.number(), z.boolean()]);
const conditionValue = z.union([scalar, z.null(), z.array(scalar).min(1).max(MAX_ARRAY_LENGTH)]);

/** The shape a `cmsEntryList` node stores in `data`. */
export class EntryListQuerySchema {
    static readonly DEFAULT_LIMIT = 10;
    static readonly MAX_LIMIT = 100;

    static readonly schema: z.ZodType<EntryListQuery, unknown> = z.strictObject({
        modelId: z
            .string({ error: issue => (issue.input === undefined ? "Choose a model." : undefined) })
            .min(1, { error: "Choose a model." })
            .max(100),
        where: EntryListQuerySchema.createWhereSchema(1).optional(),
        sort: z
            .array(
                z
                    .string()
                    .max(200)
                    .regex(/_(ASC|DESC)$/)
            )
            .min(1)
            .max(1)
            .default(["firstPublishedOn_DESC"]),
        limit: z
            .number()
            .int()
            .min(1)
            .max(EntryListQuerySchema.MAX_LIMIT)
            .default(EntryListQuerySchema.DEFAULT_LIMIT)
    });

    private static createWhereSchema(depth: number): z.ZodType<EntryListWhere> {
        const canNest = depth < MAX_WHERE_DEPTH;
        let nested: z.ZodRawShape = {};
        if (canNest) {
            const nextDepth = depth + 1;
            const nestedWhere = z.lazy(() => EntryListQuerySchema.createWhereSchema(nextDepth));
            const conditionList = z.array(nestedWhere).min(1).max(MAX_CONDITIONS).optional();
            nested = { AND: conditionList, OR: conditionList };
        }

        const schema = z
            .object(nested)
            .catchall(conditionValue)
            .refine(where => Object.keys(where).length > 0, {
                message: "A condition object needs at least one key."
            })
            .refine(where => Object.keys(where).length <= MAX_CONDITIONS, {
                message: `A condition object holds at most ${MAX_CONDITIONS} keys.`
            })
            .refine(
                where => canNest || (!Object.hasOwn(where, "AND") && !Object.hasOwn(where, "OR")),
                {
                    message: "Conditions nest at most three levels."
                }
            );

        return schema as unknown as z.ZodType<EntryListWhere>;
    }
}
