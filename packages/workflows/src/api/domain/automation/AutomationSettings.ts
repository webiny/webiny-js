import { Result } from "@webiny/feature/api";
import type { ZodType } from "zod";

export interface AutomationSettingsIssue {
    path: string;
    message: string;
}

export class AutomationSettings {
    static parse(settingsSchema: ZodType, settings: unknown): Result<unknown, string> {
        const parsed = AutomationSettings.issueIn(settingsSchema, settings);
        if (parsed.isOk()) {
            return Result.ok(parsed.value);
        }
        const { path, message } = parsed.error;
        return Result.fail(path ? `${path}: ${message}` : message);
    }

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
