import { z } from "zod";

export const wbPageNodeDataSchema = z
    .object({
        entryId: z.string().min(1),
        rootEntryId: z.string().min(1)
    })
    .strict();

export type WbPageNodeData = z.infer<typeof wbPageNodeDataSchema>;
