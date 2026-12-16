import { z } from "zod";

export const cmsModelNodeDataSchema = z
    .object({
        modelId: z
            .string({ error: issue => (issue.input === undefined ? "Choose a model." : undefined) })
            .min(1, { error: "Choose a model." })
            .max(100)
    })
    .strict();

export type CmsModelNodeData = z.infer<typeof cmsModelNodeDataSchema>;
