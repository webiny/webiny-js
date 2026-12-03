import { z } from "zod";
import { SLUG_PATTERN } from "~/api/domain/constants.js";

export const MenuSlugSchema = z
    .string()
    .min(2)
    .max(64)
    .regex(
        new RegExp(SLUG_PATTERN),
        "Slug can only contain lowercase letters, numbers and hyphens."
    );

export const CreateMenuInputSchema = z.object({
    title: z.string().trim().min(1, "Title is required.").max(200),
    slug: MenuSlugSchema,
    language: z.string().max(35).optional(),
    tree: z.array(z.any()).optional()
});
