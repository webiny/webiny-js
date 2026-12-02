import { z } from "zod";
import { MenuEditTokenSchema } from "~/api/features/UpdateMenu/schema.js";

export const PublishMenuInputSchema = z
    .object({
        revisionId: z.string().regex(/^[^#]+#\d+$/, "Revision id must be <menuId>#<version>."),
        token: MenuEditTokenSchema.optional(),
        origin: z.enum(["editor", "system"]).optional()
    })
    .strict();
