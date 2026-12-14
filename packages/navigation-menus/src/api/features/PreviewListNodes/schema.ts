import { z } from "zod";
import { MAX_LIST_NODES } from "~/api/domain/constants.js";

/** Only the count is checked here: the node shape is checked by `MenuTreeValidator`. */
export const PreviewListNodesInputSchema = z.object({
    menuId: z.string().min(1).nullish(),
    language: z.string().min(1).nullish(),
    nodes: z
        .array(z.unknown())
        .min(1, "At least one node is required.")
        .max(MAX_LIST_NODES, `At most ${MAX_LIST_NODES} nodes can be previewed at once.`)
});
