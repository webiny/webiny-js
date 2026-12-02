import { z } from "zod";

export const DEFAULT_LIST_LIMIT = 50;
export const MAX_LIST_LIMIT = 100;

export const ListMenusInputSchema = z.object({
    search: z.string().trim().optional(),
    language: z.string().optional(),
    limit: z
        .number()
        .int()
        .optional()
        .transform(limit => Math.min(MAX_LIST_LIMIT, Math.max(1, limit ?? DEFAULT_LIST_LIMIT))),
    after: z.string().optional()
});
