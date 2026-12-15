import { Result } from "@webiny/feature/api";
import type { ZodType } from "zod";

// The first problem of a step's automation settings: where it is and what is wrong.
export interface AutomationSettingsIssue {
    /** The zod issue path joined by dots; empty when the issue has no path. */
    path: string;
    message: string;
}

export class AutomationSettings {
    // Parses a step's settings with the definition's `settingsSchema`. Ok is the parsed value
    // (defaults applied); fail is the first issue as `"<path>: <message>"`, the path dot-joined and
    // omitted when empty. Save, reach and restart word their own reasons around it.
    static parse(settingsSchema: ZodType, settings: unknown): Result<unknown, string> {
        const parsed = AutomationSettings.issueIn(settingsSchema, settings);
        if (parsed.isOk()) {
            return Result.ok(parsed.value);
        }
        const { path, message } = parsed.error;
        return Result.fail(path ? `${path}: ${message}` : message);
    }

    // Parses like `parse`, but fails with the first issue split into its path and message, so the
    // save-time validation can name the settings field. Ok is the parsed value (defaults applied).
    static issueIn(schema: ZodType, settings: unknown): Result<unknown, AutomationSettingsIssue> {
        const parsed = schema.safeParse(settings);
        if (parsed.success) {
            return Result.ok(parsed.data);
        }
        const [issue] = parsed.error.issues;
        const path = issue?.path.map(String).join(".") ?? "";
        const message = issue?.message ?? "unknown error";
        return Result.fail({ path, message });
    }
}
