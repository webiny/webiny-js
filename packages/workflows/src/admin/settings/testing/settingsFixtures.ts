import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { IForcePublishApp } from "~/admin/settings/apps/abstractions.js";

export const createExclusion = (overrides: Partial<WorkflowExclusion> = {}): WorkflowExclusion => {
    return {
        userId: "user-1",
        reason: null,
        endsOn: null,
        ...overrides
    };
};

const Targets = () => null;

export const createFakeForcePublishApp = (id: string, label: string): IForcePublishApp => {
    return { id, label, TargetsRenderer: Targets };
};
