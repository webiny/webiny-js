import { vi } from "vitest";
import type { Mock } from "vitest";
import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { ExclusionsSource } from "~/admin/settings/presentation/exclusionsPage/ExclusionsSource.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";

export interface FakeExclusionsSourceOptions {
    exclusions?: WorkflowExclusion[];
    timeZone?: string;
    names?: SettingsUserName[];
}

export interface FakeExclusionsSource extends ExclusionsSource {
    getExclusions: Mock<ExclusionsSource["getExclusions"]>;
    getTimeZone: Mock<ExclusionsSource["getTimeZone"]>;
    getUserName: Mock<ExclusionsSource["getUserName"]>;
    applySaved: Mock<ExclusionsSource["applySaved"]>;
    openRemove: Mock<ExclusionsSource["openRemove"]>;
    closeDialog: Mock<ExclusionsSource["closeDialog"]>;
}

export const createFakeExclusionsSource = (
    options: FakeExclusionsSourceOptions = {}
): FakeExclusionsSource => {
    const exclusions = options.exclusions ?? [];
    const timeZone = options.timeZone ?? "Europe/Zagreb";
    const names = new Map<string, SettingsUserName>();
    const knownNames = options.names ?? [];
    for (const name of knownNames) {
        names.set(name.userId, name);
    }

    const getUserName = (userId: string): SettingsUserName => {
        const known = names.get(userId);
        if (known !== undefined) {
            return known;
        }
        return { userId, label: userId, state: "unknown", teamNames: [] };
    };

    return {
        getExclusions: vi.fn(() => exclusions),
        getTimeZone: vi.fn(() => timeZone),
        getUserName: vi.fn(getUserName),
        applySaved: vi.fn(),
        openRemove: vi.fn(),
        closeDialog: vi.fn()
    };
};
