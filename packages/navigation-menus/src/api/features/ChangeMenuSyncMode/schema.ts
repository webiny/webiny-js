import { z } from "zod";
import { SYNC_MODES } from "~/api/domain/NavigationMenuSettingsRecord.js";

export const ChangeMenuSyncModeInputSchema = z.object({
    menuId: z.string().min(1),
    syncMode: z.enum(SYNC_MODES)
});
