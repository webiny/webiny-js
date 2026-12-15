import type { ExclusionsPageVm } from "~/admin/settings/presentation/exclusionsPage/abstractions.js";

export const createExclusionsPageViewModel = (
    overrides: Partial<ExclusionsPageVm> = {}
): ExclusionsPageVm => {
    return {
        status: "ready",
        canAdd: true,
        tab: "active",
        tabs: [
            { id: "active", label: "Active" },
            { id: "expired", label: "Expired" },
            { id: "all", label: "All" }
        ],
        search: "",
        sortDirection: "asc",
        rows: [],
        empty: null,
        namesFailed: false,
        dialog: null,
        ...overrides
    };
};
