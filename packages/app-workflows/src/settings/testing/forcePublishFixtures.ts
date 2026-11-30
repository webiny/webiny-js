import { vi } from "vitest";
import type { Mock } from "vitest";
import type { WorkflowUserSummary } from "~/editor/domain/types.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { IForcePublishApp } from "~/settings/apps/abstractions.js";
import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";

export interface FakeForcePublishSource extends ForcePublishSource {
    getOverrides: Mock<ForcePublishSource["getOverrides"]>;
    getApps: Mock<ForcePublishSource["getApps"]>;
    getUserName: Mock<ForcePublishSource["getUserName"]>;
    applySaved: Mock<ForcePublishSource["applySaved"]>;
    openRemove: Mock<ForcePublishSource["openRemove"]>;
    closeDialog: Mock<ForcePublishSource["closeDialog"]>;
}

export interface FakeForcePublishSourceOptions {
    overrides?: WorkflowPublishingOverride[];
    apps?: IForcePublishApp[];
    names?: ExclusionUserName[];
}

const Targets = () => null;

// An app that describes its targets as `<label>: a, b`.
export const createFakeForcePublishApp = (id: string, label: string): IForcePublishApp => {
    return {
        id,
        label,
        TargetsRenderer: Targets,
        describeTargets: targets => `${label}: ${targets.join(", ")}`
    };
};

export const createOverride = (
    overrides: Partial<WorkflowPublishingOverride> = {}
): WorkflowPublishingOverride => {
    return { userId: "user-1", app: "cms", targets: ["article"], ...overrides };
};

export const createUserSummary = (id: string, displayName: string): WorkflowUserSummary => {
    return { id, displayName, teamIds: [], teams: [] };
};

// A page as the dialogs see it: a fixed list, apps and names, and recorded writes.
export const createFakeForcePublishSource = (
    options: FakeForcePublishSourceOptions = {}
): FakeForcePublishSource => {
    const overrides = options.overrides ?? [];
    const apps = options.apps ?? [createFakeForcePublishApp("cms", "Headless CMS")];
    const names = new Map<string, ExclusionUserName>();
    for (const name of options.names ?? []) {
        names.set(name.userId, name);
    }

    const getUserName = (userId: string): ExclusionUserName => {
        const known = names.get(userId);
        if (known !== undefined) {
            return known;
        }
        return { userId, label: userId, state: "unknown", teamNames: [] };
    };

    return {
        getOverrides: vi.fn(() => overrides),
        getApps: vi.fn(() => apps),
        getUserName: vi.fn(getUserName),
        applySaved: vi.fn(),
        openRemove: vi.fn(),
        closeDialog: vi.fn()
    };
};
