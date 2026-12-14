// @vitest-environment jsdom
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { vi } from "vitest";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import { buildExclusionRowVm } from "~/admin/settings/presentation/exclusionsPage/buildExclusionRowVm.js";
import { createAnaExclusion } from "~/admin/settings/testing/exclusionFixtures.js";
import { createBenExclusion } from "~/admin/settings/testing/exclusionFixtures.js";
import { createCidExclusion } from "~/admin/settings/testing/exclusionFixtures.js";
import { EXCLUSIONS_NOW } from "~/admin/settings/testing/exclusionFixtures.js";
import { NEW_YORK } from "~/admin/settings/testing/exclusionFixtures.js";
import { ZAGREB } from "~/admin/settings/testing/exclusionFixtures.js";
import { createExclusionsPageSetup } from "~/admin/settings/testing/exclusionsPageSetup.js";
import type { ExclusionsPageSetup } from "~/admin/settings/testing/exclusionsPageSetup.js";

const EVERYONE = "Everyone in the reviewing teams can be assigned automatically.";

const createReadyPage = async (
    exclusions: WorkflowExclusion[],
    timeZone = ZAGREB
): Promise<ExclusionsPageSetup> => {
    const setup = createExclusionsPageSetup(exclusions);
    await setup.presenter.init({ canManage: true, timeZone });
    return setup;
};

const NAMES: Record<string, string> = {
    "user-ana": "Ana Kovač",
    "user-ben": "Ben Babić"
};

// Answers an ids lookup the server's way: a named id is found, every other id is missing.
const answerLookup = async (
    params: ListWorkflowUsersUseCase.Params
): ListWorkflowUsersUseCase.Return => {
    const ids = params.ids ?? [];
    const found = ids.filter(id => NAMES[id] !== undefined);
    const users = found.map(id => {
        return createWorkflowUserSummary({ id, displayName: NAMES[id], teamIds: [] });
    });
    const missingIds = ids.filter(id => NAMES[id] === undefined);
    const list: WorkflowUserList = { users, missingIds };
    return Result.ok(list);
};

// A loaded page whose name lookup finds Ana and Ben and reports every other user as deleted.
const createNamedPage = async (exclusions: WorkflowExclusion[]): Promise<ExclusionsPageSetup> => {
    const setup = createExclusionsPageSetup(exclusions);
    setup.listWorkflowUsers.execute.mockImplementation(answerLookup);
    await setup.presenter.init({ canManage: true, timeZone: ZAGREB });
    return setup;
};

const createThree = (): WorkflowExclusion[] => {
    return [createCidExclusion(), createAnaExclusion(), createBenExclusion()];
};

describe("ExclusionsPagePresenter: rows (R322, R323)", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(EXCLUSIONS_NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("offers the Active, Expired and All tabs and starts on Active", async () => {
        const { presenter } = await createReadyPage(createThree());

        expect(presenter.vm.tab).toBe("active");
        expect(presenter.vm.tabs).toEqual([
            { id: "active", label: "Active" },
            { id: "expired", label: "Expired" },
            { id: "all", label: "All" }
        ]);
    });

    it("shows the active entries on Active, sorted by label", async () => {
        const { presenter } = await createReadyPage(createThree());

        expect(presenter.vm.rows.map(row => row.userId)).toEqual(["user-ana", "user-ben"]);
    });

    it("shows the team names of a looked-up user as the row's sub line", async () => {
        const setup = createExclusionsPageSetup(createThree());
        setup.listWorkflowUsers.execute.mockImplementation(async params => {
            const answered = await answerLookup(params);
            const users = answered.value.users.map(user => {
                if (user.id !== "user-ana") {
                    return user;
                }
                return {
                    ...user,
                    teams: [
                        { id: "t1", name: "Editors" },
                        { id: "t2", name: "Legal" }
                    ]
                };
            });
            return Result.ok({ ...answered.value, users });
        });
        await setup.presenter.init({ canManage: true, timeZone: ZAGREB });

        const rows = setup.presenter.vm.rows;
        expect(rows.find(row => row.userId === "user-ana")?.subLine).toBe("Editors, Legal");
        expect(rows.find(row => row.userId === "user-ben")?.subLine).toBeNull();
    });

    it("shows the expired entries on Expired and every entry on All", async () => {
        const { presenter } = await createReadyPage(createThree());

        presenter.setTab("expired");
        expect(presenter.vm.tab).toBe("expired");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual(["user-cid"]);

        presenter.setTab("all");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual([
            "user-ana",
            "user-ben",
            "user-cid"
        ]);
    });

    it("builds render-ready rows: name, reason, until and status", async () => {
        const { presenter } = await createNamedPage(createThree());
        presenter.setTab("all");

        const [ana, ben, cid] = presenter.vm.rows;

        expect(ana).toEqual({
            userId: "user-ana",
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
            removeLabel: "Remove exclusion for Ana Kovač"
        });
        expect(ben.reason).toBe("No reason given");
        expect(ben.reasonMuted).toBe(true);
        expect(ben.untilLabel).toBe("Until removed");
        expect(ben.untilTitle).toBe("Until removed");
        expect(cid.status).toBe("expired");
        expect(cid.statusLabel).toBe("Expired");
        expect(cid.untilLabel).toBe("End of 10 Oct 2026");
    });

    it("shows the end in the viewer's zone (D110, QBZ-95)", async () => {
        const { presenter } = await createReadyPage(createThree(), NEW_YORK);

        const ana = presenter.vm.rows.find(row => row.userId === "user-ana");

        expect(ana?.untilLabel).toBe("20 Oct 2026, 17:59");
    });

    it("is active until the instant its end passes (endsOn > now)", async () => {
        const { presenter } = await createReadyPage([createAnaExclusion()]);

        vi.setSystemTime(Date.parse("2026-10-20T21:59:59.998Z"));
        expect(presenter.vm.rows.map(row => row.status)).toEqual(["active"]);

        vi.setSystemTime(Date.parse("2026-10-20T21:59:59.999Z"));
        expect(presenter.vm.rows).toEqual([]);
        presenter.setTab("expired");
        expect(presenter.vm.rows.map(row => row.statusLabel)).toEqual(["Expired"]);
    });

    it("sorts by the name once one is known (Q66)", async () => {
        const { presenter } = await createReadyPage(createThree());
        const zed = createWorkflowUserSummary({ id: "user-zed", displayName: "Aaron Zec" });
        const exclusions = [...createThree(), { userId: "user-zed", reason: null, endsOn: null }];

        presenter.applySaved({
            settings: { exclusions },
            change: "add",
            user: zed
        });

        expect(presenter.vm.rows.map(row => row.label)).toEqual([
            "Aaron Zec",
            "user-ana",
            "user-ben"
        ]);
    });

    it("starts sorted ascending by name and flips the order with toggleSort", async () => {
        const { presenter } = await createNamedPage(createThree());
        presenter.setTab("all");

        expect(presenter.vm.sortDirection).toBe("asc");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual([
            "user-ana",
            "user-ben",
            "user-cid"
        ]);

        presenter.toggleSort();
        expect(presenter.vm.sortDirection).toBe("desc");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual([
            "user-cid",
            "user-ben",
            "user-ana"
        ]);

        presenter.toggleSort();
        expect(presenter.vm.sortDirection).toBe("asc");
    });

    it("filters the rows by the display name, ignoring case, after the tab", async () => {
        const { presenter } = await createNamedPage(createThree());

        presenter.setSearch("ANA");
        expect(presenter.vm.search).toBe("ANA");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual(["user-ana"]);

        presenter.setTab("expired");
        expect(presenter.vm.rows).toEqual([]);

        presenter.setSearch("");
        expect(presenter.vm.rows.map(row => row.userId)).toEqual(["user-cid"]);
    });

    it("has no empty state while rows show", async () => {
        const { presenter } = await createReadyPage(createThree());

        expect(presenter.vm.empty).toBeNull();
    });

    it("shows `No exclusions` with Add for an empty list", async () => {
        const { presenter } = await createReadyPage([]);

        expect(presenter.vm.empty).toEqual({
            title: "No exclusions",
            text: "Everyone in the reviewing teams can be assigned automatically.",
            showAdd: true,
            showClearSearch: false
        });
    });

    it("shows `No expired exclusions` without Add on an empty Expired tab", async () => {
        const { presenter } = await createReadyPage([createAnaExclusion()]);

        presenter.setTab("expired");

        expect(presenter.vm.empty).toEqual({
            title: "No expired exclusions",
            text: "Exclusions move here after their end date.",
            showAdd: false,
            showClearSearch: false
        });
    });

    it("shows `No exclusions` with Add on an empty Active tab (B27)", async () => {
        const { presenter } = await createReadyPage([createCidExclusion()]);

        expect(presenter.vm.empty).toEqual({
            title: "No exclusions",
            text: EVERYONE,
            showAdd: true,
            showClearSearch: false
        });
    });

    it("shows `No one matches` with Clear search and no text when a search empties the tab", async () => {
        const { presenter } = await createNamedPage(createThree());

        presenter.setTab("all");
        presenter.setSearch("zed");

        expect(presenter.vm.empty).toEqual({
            title: "No one matches \u201czed\u201d",
            text: null,
            showAdd: false,
            showClearSearch: true
        });
    });
});

describe("buildExclusionRowVm (R323, QBZ-91)", () => {
    it("mutes a deleted user's row and adds the sub line", () => {
        const row = buildExclusionRowVm(
            createAnaExclusion(),
            { userId: "user-ana", label: "Deleted user", state: "deleted", teamNames: [] },
            EXCLUSIONS_NOW,
            ZAGREB
        );

        expect(row.label).toBe("Deleted user");
        expect(row.muted).toBe(true);
        expect(row.initials).toBeNull();
        expect(row.subLine).toBe("This user no longer exists");
        expect(row.editLabel).toBe("Edit exclusion for Deleted user");
        expect(row.removeLabel).toBe("Remove exclusion for Deleted user");
    });

    it("shows the team names of a found user as the sub line, and none without teams", () => {
        const withTeams = buildExclusionRowVm(
            createBenExclusion(),
            {
                userId: "user-ben",
                label: "Ben Babić",
                state: "found",
                teamNames: ["Editors", "Legal"]
            },
            EXCLUSIONS_NOW,
            ZAGREB
        );
        const withoutTeams = buildExclusionRowVm(
            createBenExclusion(),
            { userId: "user-ben", label: "Ben Babić", state: "found", teamNames: [] },
            EXCLUSIONS_NOW,
            ZAGREB
        );

        expect(withTeams.subLine).toBe("Editors, Legal");
        expect(withoutTeams.subLine).toBeNull();
    });

    it("keeps the deleted note for a deleted user", () => {
        const row = buildExclusionRowVm(
            createAnaExclusion(),
            { userId: "user-ana", label: "Deleted user", state: "deleted", teamNames: ["Legal"] },
            EXCLUSIONS_NOW,
            ZAGREB
        );

        expect(row.subLine).toBe("This user no longer exists");
    });

    it("has no initials for a user whose name is not known yet", () => {
        const row = buildExclusionRowVm(
            createBenExclusion(),
            { userId: "user-ben", label: "user-ben", state: "unknown", teamNames: [] },
            EXCLUSIONS_NOW,
            ZAGREB
        );

        expect(row.initials).toBeNull();
    });

    it("names a found user", () => {
        const row = buildExclusionRowVm(
            createBenExclusion(),
            { userId: "user-ben", label: "Ben Babić", state: "found", teamNames: [] },
            EXCLUSIONS_NOW,
            ZAGREB
        );

        expect(row.label).toBe("Ben Babić");
        expect(row.muted).toBe(false);
        expect(row.initials).toBe("BB");
        expect(row.subLine).toBeNull();
        expect(row.editLabel).toBe("Edit exclusion for Ben Babić");
    });
});
