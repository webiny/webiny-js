import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { IForcePublishApp } from "~/admin/settings/apps/abstractions.js";

// An exclusion of `user-1` with no reason and no end date; `overrides` win.
export const createExclusion = (overrides: Partial<WorkflowExclusion> = {}): WorkflowExclusion => {
    return {
        userId: "user-1",
        reason: null,
        endsOn: null,
        ...overrides
    };
};

const Targets = () => null;

// An app with a no-op targets renderer.
export const createFakeForcePublishApp = (id: string, label: string): IForcePublishApp => {
    return { id, label, TargetsRenderer: Targets };
};
