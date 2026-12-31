import type { TenantMoveStepName } from "~/shared/TenantMoveRecord.js";

/* What a move does in each step. */
export const STEP_LABELS: Record<TenantMoveStepName, string> = {
    check: "Check the new storage",
    copy: "Copy the data",
    verify: "Check the copied data",
    access: "Compare who has access",
    switch: "Switch the tenant",
    catchUp: "Catch up with the latest changes"
};

/* The same, while it's doing it. */
export const STEP_ACTIVITIES: Record<TenantMoveStepName, string> = {
    check: "Checking the new storage",
    copy: "Copying the data",
    verify: "Checking the copied data",
    access: "Comparing who has access",
    switch: "Switching the tenant",
    catchUp: "Catching up with the latest changes"
};
