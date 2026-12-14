import { z } from "zod";
import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { MIN_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { SLUG_PATTERN } from "~/shared/menuSlug.js";

export const MenuSlugSchema = z
    .string()
    .min(MIN_SLUG_LENGTH)
    .max(MAX_SLUG_LENGTH)
    .regex(
        new RegExp(SLUG_PATTERN),
        "Slug can only contain lowercase letters, numbers and hyphens."
    );

export const CreateMenuInputSchema = z.object({
    title: z.string().trim().min(1, "Title is required.").max(200),
    slug: MenuSlugSchema,
    language: z.string().max(35).nullish(),
    tree: z.array(z.any()).nullish()
});
