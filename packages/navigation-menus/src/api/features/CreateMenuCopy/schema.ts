import { z } from "zod";
import { SYNC_MODES } from "~/api/domain/NavigationMenuSettingsRecord.js";

export const CreateMenuCopyInputSchema = z.object({
    menuId: z.string().min(1),
    language: z.string().trim().min(1, "Language is required.").max(35),
    syncMode: z.enum(SYNC_MODES).optional()
});
