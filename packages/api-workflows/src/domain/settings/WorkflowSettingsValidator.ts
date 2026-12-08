import { Result } from "@webiny/feature/api";
import { WorkflowSettingsValidationError } from "./errors.js";
import type { WorkflowExclusion } from "./types.js";
import type { WorkflowPublishingOverride } from "./types.js";
import type { WorkflowSettings } from "./types.js";

const fail = (message: string, userId: string, app?: string) => {
    return Result.fail(
        new WorkflowSettingsValidationError(message, app ? { userId, app } : { userId })
    );
};

/** One entry per user (D105); end dates are stored as UTC instants (D43, D110). */
export class WorkflowSettingsValidator {
    public static validate(
        settings: WorkflowSettings
    ): Result<WorkflowSettings, WorkflowSettingsValidationError> {
        const userIds = new Set<string>();
        const exclusions: WorkflowExclusion[] = [];

        for (const exclusion of settings.exclusions) {
            const userId = (exclusion.userId ?? "").trim();
            if (!userId) {
                return fail("Every exclusion needs a user.", "");
            }
            if (userIds.has(userId)) {
                return fail("This user is already in the list. Edit it instead.", userId);
            }
            userIds.add(userId);

            let endsOn: string | undefined;
            if (exclusion.endsOn) {
                const time = Date.parse(exclusion.endsOn);
                if (Number.isNaN(time)) {
                    return fail(`The end date "${exclusion.endsOn}" is not a valid date.`, userId);
                }
                endsOn = new Date(time).toISOString();
            }

            const reason = exclusion.reason?.trim();
            exclusions.push({
                userId,
                ...(reason ? { reason } : {}),
                ...(endsOn ? { endsOn } : {})
            });
        }

        const overrideKeys = new Set<string>();
        const publishingOverrides: WorkflowPublishingOverride[] = [];

        for (const override of settings.publishingOverrides) {
            const userId = (override.userId ?? "").trim();
            if (!userId) {
                return fail("Every publishing override needs a user.", "");
            }
            const app = (override.app ?? "").trim();
            if (!app) {
                return fail("Every publishing override needs an app.", userId);
            }
            const targets = (override.targets ?? []).map(target => target.trim()).filter(Boolean);
            if (targets.length === 0) {
                return fail("Every publishing override needs at least one target.", userId, app);
            }
            if (targets.includes("*") && targets.length > 1) {
                return fail("A wildcard cannot be combined with other targets.", userId, app);
            }
            const key = JSON.stringify([userId, app]);
            if (overrideKeys.has(key)) {
                return fail(
                    "This user is already in the list for this app. Edit it instead.",
                    userId,
                    app
                );
            }
            overrideKeys.add(key);
            publishingOverrides.push({ userId, app, targets });
        }

        return Result.ok({ exclusions, publishingOverrides });
    }
}
