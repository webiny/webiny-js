import { z } from "zod";

export const cmsEntryNodeDataSchema = z
    .object({
        modelId: z.string().min(1).max(100),
        entryId: z
            .string()
            .min(1)
            .max(100)
            .regex(/^[^#]+$/)
    })
    .strict();

export type CmsEntryNodeData = z.infer<typeof cmsEntryNodeDataSchema>;
