import { z } from "zod";
import { MenuSlugSchema } from "~/api/features/CreateMenu/schema.js";

export const ChangeMenuSlugInputSchema = z.object({
    groupId: z.string().min(1),
    slug: MenuSlugSchema
});
