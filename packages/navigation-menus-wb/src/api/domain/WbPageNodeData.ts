import { z } from "zod";

export const wbPageNodeDataSchema = z
    .object({
        entryId: z
            .string({ error: issue => (issue.input === undefined ? "Choose a page." : undefined) })
            .min(1, { error: "Choose a page." }),
        rootEntryId: z
            .string({ error: issue => (issue.input === undefined ? "Choose a page." : undefined) })
            .min(1, { error: "Choose a page." })
    })
    .strict();

export type WbPageNodeData = z.infer<typeof wbPageNodeDataSchema>;
