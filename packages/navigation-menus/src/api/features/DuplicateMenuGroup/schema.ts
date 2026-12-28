import { z } from "zod";
import { MenuSlugSchema } from "~/api/features/CreateMenu/schema.js";

export const DuplicateMenuGroupInputSchema = z.object({
    menuId: z.string().min(1),
    slug: MenuSlugSchema,
    title: z.string().trim().min(1, "Title is required.").max(200)
});
