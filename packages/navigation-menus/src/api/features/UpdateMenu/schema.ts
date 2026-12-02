import { z } from "zod";

export const MenuEditTokenSchema = z.object({
    systemStamp: z.string().nullable(),
    savedOn: z.string().min(1),
    latestRevisionId: z.string().min(1),
    publishedRevisionId: z.string().nullable()
});

export const UpdateMenuInputSchema = z
    .object({
        menuId: z.string().min(1),
        token: MenuEditTokenSchema,
        title: z.string().trim().min(1, "Title is required.").max(200).optional(),
        tree: z.array(z.any()).optional(),
        settings: z.record(z.string(), z.unknown()).optional()
    })
    .strict();
