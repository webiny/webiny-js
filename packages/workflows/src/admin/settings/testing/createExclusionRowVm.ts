import type { ExclusionRowVm } from "~/admin/settings/presentation/exclusionsPage/abstractions.js";

export const createExclusionRowVm = (overrides: Partial<ExclusionRowVm> = {}): ExclusionRowVm => {
    return {
        userId: "user-1",
        label: "Ana Kovač",
        muted: false,
        initials: "AK",
        subLine: null,
        reason: "On leave",
        reasonMuted: false,
        untilLabel: "End of 20 Oct 2026",
        untilTitle: "Tue 20 Oct 2026, 23:59 CEST (Europe/Zagreb)",
        status: "active",
        statusLabel: "Active",
        editLabel: "Edit exclusion for Ana Kovač",
        removeLabel: "Remove exclusion for Ana Kovač",
        ...overrides
    };
};
