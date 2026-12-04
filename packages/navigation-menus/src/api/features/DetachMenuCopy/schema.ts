import { z } from "zod";
import { MenuSlugSchema } from "~/api/features/CreateMenu/schema.js";

export const DetachMenuCopyInputSchema = z.object({
    menuId: z.string().min(1),
    slug: MenuSlugSchema
});
