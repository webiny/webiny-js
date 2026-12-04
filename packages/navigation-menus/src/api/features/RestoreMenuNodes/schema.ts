import { z } from "zod";
import { MenuEditTokenSchema } from "~/api/features/UpdateMenu/schema.js";

export const RestoreMenuNodesInputSchema = z.object({
    menuId: z.string().min(1),
    nodeIds: z.array(z.string().min(1)).min(1, "Select at least one node."),
    token: MenuEditTokenSchema
});
