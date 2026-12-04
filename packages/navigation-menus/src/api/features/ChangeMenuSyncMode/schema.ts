import { z } from "zod";

export const ChangeMenuSyncModeInputSchema = z.object({
    menuId: z.string().min(1),
    syncMode: z.enum(["manual", "draft", "publish", "publishWhenTranslated"])
});
