import type { RemoveExclusionDialogVm } from "~/admin/settings/presentation/removeDialog/abstractions.js";

export const createRemoveExclusionDialogViewModel = (
    overrides: Partial<RemoveExclusionDialogVm> = {}
): RemoveExclusionDialogVm => {
    return {
        title: "Remove exclusion?",
        body: "Ana Kovač can be assigned automatically again. Nothing changes for work they already hold.",
        alert: null,
        removing: false,
        ...overrides
    };
};
