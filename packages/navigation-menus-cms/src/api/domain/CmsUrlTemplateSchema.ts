import { z } from "zod";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";

const MAX_LENGTH = 500;

/** The save-time rules of a stored CMS URL template. */
export class CmsUrlTemplateSchema {
    static readonly schema: z.ZodType<string> = z
        .string()
        .trim()
        .min(1, "Enter a URL template.")
        .max(MAX_LENGTH, `Use at most ${MAX_LENGTH} characters.`)
        .refine(value => CmsUrlTemplateSchema.hasSafePrefix(value), {
            message: "Start with / (not // or /\\) or with http:// or https://."
        })
        .superRefine((value, ctx) => {
            for (const message of UrlTemplate.validate(value).errors) {
                ctx.addIssue({ code: "custom", message });
            }
        });

    private static hasSafePrefix(value: string): boolean {
        if (value.startsWith("/")) {
            return !value.startsWith("//") && !value.startsWith("/\\");
        }
        const lower = value.toLowerCase();
        return lower.startsWith("http://") || lower.startsWith("https://");
    }
}
