import { z } from "zod";
import type { EntryListQuery, EntryListWhere } from "./EntryListQuery.js";

export const CMS_ENTRY_LIST_DEFAULT_LIMIT = 10;
export const CMS_ENTRY_LIST_MAX_LIMIT = 100;

/** The longest string value a condition may hold. */
const MAX_VALUE_LENGTH = 200;
const MAX_ARRAY_LENGTH = 50;

/** The most conditions in one `AND` / `OR` list and the most keys in one condition object. */
const MAX_CONDITIONS = 50;

/** The top-level `where` is depth 1; nesting through `AND` / `OR` goes down to depth 3. */
const MAX_WHERE_DEPTH = 3;

const scalar = z.union([z.string().max(MAX_VALUE_LENGTH), z.number(), z.boolean()]);
const conditionValue = z.union([scalar, z.null(), z.array(scalar).min(1).max(MAX_ARRAY_LENGTH)]);

const createWhereSchema = (depth: number): z.ZodType<EntryListWhere> => {
    const canNest = depth < MAX_WHERE_DEPTH;
    const nested = canNest
        ? {
              AND: z
                  .array(z.lazy(() => createWhereSchema(depth + 1)))
                  .min(1)
                  .max(MAX_CONDITIONS)
                  .optional(),
              OR: z
                  .array(z.lazy(() => createWhereSchema(depth + 1)))
                  .min(1)
                  .max(MAX_CONDITIONS)
                  .optional()
          }
        : {};

    return z
        .object(nested)
        .catchall(conditionValue)
        .refine(where => Object.keys(where).length > 0, {
            message: "A condition object needs at least one key."
        })
        .refine(where => Object.keys(where).length <= MAX_CONDITIONS, {
            message: `A condition object holds at most ${MAX_CONDITIONS} keys.`
        })
        .refine(where => canNest || (!Object.hasOwn(where, "AND") && !Object.hasOwn(where, "OR")), {
            message: "Conditions nest at most three levels."
        }) as unknown as z.ZodType<EntryListWhere>;
};

export const entryListQuerySchema: z.ZodType<EntryListQuery, unknown> = z.strictObject({
    modelId: z
        .string({ error: issue => (issue.input === undefined ? "Choose a model." : undefined) })
        .min(1, { error: "Choose a model." })
        .max(100),
    where: createWhereSchema(1).optional(),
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
        .max(CMS_ENTRY_LIST_MAX_LIMIT)
        .default(CMS_ENTRY_LIST_DEFAULT_LIMIT)
});
