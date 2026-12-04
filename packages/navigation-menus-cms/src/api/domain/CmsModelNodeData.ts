import { z } from "zod";

export const cmsModelNodeDataSchema = z
    .object({
        modelId: z.string().min(1).max(100)
    })
    .strict();

export type CmsModelNodeData = z.infer<typeof cmsModelNodeDataSchema>;
