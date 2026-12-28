import { z } from "zod";

export const cmsEntryNodeDataSchema = z
    .object({
        modelId: z
            .string({ error: issue => (issue.input === undefined ? "Choose a model." : undefined) })
            .min(1, { error: "Choose a model." })
            .max(100),
        entryId: z
            .string({
                error: issue => (issue.input === undefined ? "Choose an entry." : undefined)
            })
            .min(1, { error: "Choose an entry.", abort: true })
            .max(100)
            .regex(/^[^#]+$/)
    })
    .strict();

export type CmsEntryNodeData = z.infer<typeof cmsEntryNodeDataSchema>;
