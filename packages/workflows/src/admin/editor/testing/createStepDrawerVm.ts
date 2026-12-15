import type { StepDrawerPresenter } from "~/admin/editor/presentation/stepDrawer/abstractions.js";

// A closed drawer's view model: nothing open, every list empty; a test overrides what it asserts on.
export const createStepDrawerVm = (
    overrides: Partial<StepDrawerPresenter.ViewModel> = {}
): StepDrawerPresenter.ViewModel => {
    return {
        open: false,
        kind: "unknown",
        typeLabel: "",
        title: "",
        subtitle: "",
        footerText: "",
        doneLabel: "Done",
        readOnly: false,
        licenceAlert: null,
        topError: null,
        form: null,
        switchConfirmation: null,
        errorTab: null,
        notice: null,
        warnings: [],
        ruleErrors: [],
        ruleIssues: [],
        testRouting: {
            requesterId: null,
            folderId: null,
            canRun: false,
            hint: null,
            buttonLabel: "Test routing",
            status: "idle",
            stale: false,
            result: null,
            errorMessage: null
        },
        assignment: { stepTeamIds: [], strategy: null },
        selectedTeams: [],
        automations: {
            cards: [],
            emptyText: "No automations are available for this model.",
            warning: null,
            settingsWarning: null
        },
        aiModels: { options: [], selected: null, empty: false },
        ...overrides
    };
};
