import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { TestRoutingVm } from "~/admin/editor/presentation/stepDrawer/abstractions.js";

export const createTestRoutingVm = (overrides: Partial<TestRoutingVm> = {}): TestRoutingVm => {
    return {
        requesterId: null,
        folderId: null,
        canRun: false,
        hint: "Choose a requester to test.",
        buttonLabel: "Test routing",
        status: "idle",
        stale: false,
        result: null,
        errorMessage: null,
        ...overrides
    };
};

export const createTestRoutingResultVm = (
    overrides: Partial<TestRoutingResultVm> = {}
): TestRoutingResultVm => {
    return {
        ownerLabel: "Ivan Horvat",
        ownerIcon: "person",
        reason: "Assigned by rule 1",
        trace: [
            {
                ruleId: "r1",
                tag: "Matched",
                label: "Rule 1: If requester is in Marketing → Ivan Horvat",
                reason: "All conditions match."
            },
            {
                ruleId: "r2",
                tag: "Skipped",
                label: "Rule 2: Always → Editors team pool",
                reason: "An earlier rule matched."
            }
        ],
        strategyLine: "Not used: a rule chose the reviewer.",
        skipped: [{ name: "Ana Kovac", reason: "Excluded from reviews." }],
        ...overrides
    };
};
