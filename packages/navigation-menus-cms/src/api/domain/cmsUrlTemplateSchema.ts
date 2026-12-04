import { z } from "zod";
import { validateUrlTemplate } from "@webiny/api-core/features/navigationMenus/index.js";

const MAX_LENGTH = 500;

const hasSafePrefix = (value: string): boolean => {
    if (value.startsWith("/")) {
        return !value.startsWith("//") && !value.startsWith("/\\");
    }
    const lower = value.toLowerCase();
    return lower.startsWith("http://") || lower.startsWith("https://");
};

export const cmsUrlTemplateSchema: z.ZodType<string> = z
    .string()
    .trim()
    .min(1, "Enter a URL template.")
    .max(MAX_LENGTH, `Use at most ${MAX_LENGTH} characters.`)
    .refine(hasSafePrefix, {
        message: "Start with / (not // or /\\) or with http:// or https://."
    })
    .superRefine((value, ctx) => {
        for (const message of validateUrlTemplate(value).errors) {
            ctx.addIssue({ code: "custom", message });
        }
    });
