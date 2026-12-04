import { z } from "zod";

export const CreateMenuCopyInputSchema = z.object({
    menuId: z.string().min(1),
    language: z.string().trim().min(1, "Language is required.").max(35),
    syncMode: z.enum(["manual", "draft", "publish", "publishWhenTranslated"]).optional()
});
