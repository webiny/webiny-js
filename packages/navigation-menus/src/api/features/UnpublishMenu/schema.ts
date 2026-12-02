import { z } from "zod";
import { MenuEditTokenSchema } from "~/api/features/UpdateMenu/schema.js";

export const UnpublishMenuInputSchema = z
    .object({
        menuId: z.string().min(1),
        token: MenuEditTokenSchema
    })
    .strict();
