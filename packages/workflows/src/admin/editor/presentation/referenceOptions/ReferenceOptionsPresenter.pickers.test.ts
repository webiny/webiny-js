// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import { createResultDeferred } from "~/admin/editor/testing/createResultDeferred.js";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createListedUser } from "~/admin/editor/testing/routingStepFixtures.js";

afterEach(() => {
    vi.useRealTimers();
});

// Lets every pending promise continuation run (the tests use real timers except where they fake them).
const flush = (): Promise<void> => {
    return new Promise<void>(resolve => setTimeout(resolve, 0));
};

const ADA = createListedUser("user-1", "Ada Lovelace", ["team-1"]);
const GRACE = createListedUser("user-2", "Grace Hopper", ["team-2"]);

const openedSetup = async () => {
    const setup = createEditorPresenterSetup();
    setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
    setup.folderExists.execute.mockResolvedValue(Result.ok(true));
    await setup.presenter.init(setup.params);
    setup.listWorkflowUsers.execute.mockClear();
    return setup;
};

describe("ReferenceOptionsPresenter: user search (R307)", () => {
    it("runs an empty search at once with the default limit and no team scope", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({ users: [ADA, GRACE], missingIds: [] })
        );

        setup.referenceOptions.searchUsers("");
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.items).toHaveLength(2));

        expect(setup.listWorkflowUsers.execute).toHaveBeenCalledWith({
            search: null,
            ids: null,
            teamIds: null,
            limit: 50
        });
        expect(setup.referenceOptions.vm.users.loading).toBe(false);
        expect(setup.referenceOptions.vm.users.failed).toBe(false);
    });

    it("debounces a typed search by 250 ms", async () => {
        const setup = await openedSetup();
        vi.useFakeTimers();

        setup.referenceOptions.searchUsers("ad");
        setup.referenceOptions.searchUsers("ada");
        await vi.advanceTimersByTimeAsync(249);
        expect(setup.listWorkflowUsers.execute).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);

        expect(setup.listWorkflowUsers.execute).toHaveBeenCalledTimes(1);
        expect(setup.listWorkflowUsers.execute).toHaveBeenCalledWith({
            search: "ada",
            ids: null,
            teamIds: null,
            limit: 50
        });
    });

    it("drops the answer of an older search", async () => {
        const setup = await openedSetup();
        const slow = createResultDeferred<WorkflowUserList>();
        setup.listWorkflowUsers.execute.mockReturnValueOnce(slow.promise);
        setup.listWorkflowUsers.execute.mockResolvedValueOnce(
            Result.ok({ users: [GRACE], missingIds: [] })
        );

        setup.referenceOptions.searchUsers("");
        setup.referenceOptions.retryUsers();
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.items).toEqual([GRACE]));
        slow.resolve({ users: [ADA], missingIds: [] });
        await flush();

        expect(setup.referenceOptions.vm.users.items).toEqual([GRACE]);
        expect(setup.referenceOptions.vm.users.loading).toBe(false);
    });

    it("keeps the found users as known, so a picked value is never looked up again", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({ users: [ADA], missingIds: [] })
        );

        setup.referenceOptions.searchUsers("");
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.items).toEqual([ADA]));

        expect(setup.referenceOptions.vm.references.users.get("user-1")).toEqual({
            id: "user-1",
            label: "Ada Lovelace",
            state: "found"
        });
        expect(setup.referenceOptions.vm.references.userTeamIds.get("user-1")).toEqual(["team-1"]);
        expect(setup.referenceOptions.vm.users.selected).toEqual([ADA]);
    });

    it("reports a failed search and searches again on retry", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        setup.referenceOptions.searchUsers("");
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.failed).toBe(true));
        expect(setup.referenceOptions.vm.users.loading).toBe(false);

        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({ users: [ADA], missingIds: [] })
        );
        setup.referenceOptions.retryUsers();
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.items).toEqual([ADA]));
        expect(setup.referenceOptions.vm.users.failed).toBe(false);
    });
});

describe("ReferenceOptionsPresenter: target member search (R286, R307)", () => {
    it("scopes the search to the step's teams and answers per team set, whatever the order", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValue(
            Result.ok({ users: [ADA], missingIds: [] })
        );

        setup.referenceOptions.searchTargetMembers(["team-1", "team-2"], "");
        await vi.waitFor(() => {
            expect(setup.referenceOptions.getTargetMembers(["team-1", "team-2"]).items).toEqual([
                ADA
            ]);
        });

        expect(setup.listWorkflowUsers.execute).toHaveBeenCalledWith({
            search: null,
            ids: null,
            teamIds: ["team-1", "team-2"],
            limit: 50
        });
        expect(setup.referenceOptions.getTargetMembers(["team-2", "team-1"]).items).toEqual([ADA]);
        expect(setup.referenceOptions.getTargetMembers(["team-3"]).items).toEqual([]);
        expect(setup.referenceOptions.getTargetMembers(["team-3"]).loading).toBe(false);
    });

    it("passes the typed text after the debounce", async () => {
        const setup = await openedSetup();
        vi.useFakeTimers();

        setup.referenceOptions.searchTargetMembers(["team-1"], "gra");
        await vi.advanceTimersByTimeAsync(250);

        expect(setup.listWorkflowUsers.execute).toHaveBeenCalledWith({
            search: "gra",
            ids: null,
            teamIds: ["team-1"],
            limit: 50
        });
    });

    it("asks nothing for a step without teams", async () => {
        const setup = await openedSetup();

        setup.referenceOptions.searchTargetMembers([], "");

        expect(setup.listWorkflowUsers.execute).not.toHaveBeenCalled();
        expect(setup.referenceOptions.getTargetMembers([]).items).toEqual([]);
        expect(setup.referenceOptions.getTargetMembers([]).loading).toBe(false);
    });

    it("drops the answer of an older member search and keeps the user search apart", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValueOnce(
            Result.ok({ users: [GRACE], missingIds: [] })
        );
        setup.referenceOptions.searchUsers("");
        await vi.waitFor(() => expect(setup.referenceOptions.vm.users.items).toEqual([GRACE]));
        const slow = createResultDeferred<WorkflowUserList>();
        setup.listWorkflowUsers.execute.mockReturnValueOnce(slow.promise);
        setup.listWorkflowUsers.execute.mockResolvedValueOnce(
            Result.ok({ users: [ADA], missingIds: [] })
        );

        setup.referenceOptions.searchTargetMembers(["team-1"], "");
        setup.referenceOptions.retryTargetMembers(["team-1"]);
        await vi.waitFor(() => {
            expect(setup.referenceOptions.getTargetMembers(["team-1"]).items).toEqual([ADA]);
        });
        slow.resolve({ users: [GRACE], missingIds: [] });
        await flush();

        expect(setup.referenceOptions.getTargetMembers(["team-1"]).items).toEqual([ADA]);
        expect(setup.referenceOptions.vm.users.items).toEqual([GRACE]);
    });

    it("reports a failed member search", async () => {
        const setup = await openedSetup();
        setup.listWorkflowUsers.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "down" }))
        );

        setup.referenceOptions.searchTargetMembers(["team-1"], "");

        await vi.waitFor(() => {
            expect(setup.referenceOptions.getTargetMembers(["team-1"]).failed).toBe(true);
        });
    });

    it("makes no member lookup while the review step type is unavailable (teams off, R290)", async () => {
        const setup = createEditorPresenterSetup();
        setup.listStepTypes.execute.mockResolvedValue(
            Result.ok(
                createStepTypes().map(item => {
                    return item.type === "review"
                        ? { ...item, available: false, unavailableReason: "Teams are not enabled." }
                        : item;
                })
            )
        );
        await setup.presenter.init(setup.params);
        setup.listWorkflowUsers.execute.mockClear();

        setup.referenceOptions.searchTargetMembers(["team-1"], "");

        expect(setup.listWorkflowUsers.execute).not.toHaveBeenCalled();
        expect(setup.referenceOptions.getTargetMembers(["team-1"]).items).toEqual([]);
    });
});

describe("ReferenceOptionsPresenter: folder options (R292, Q54)", () => {
    it("lists the app's folders once per model and reports loading and failure", async () => {
        const setup = createEditorPresenterSetup();
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));
        const slow = createResultDeferred<AppFolder[]>();
        setup.listAppFolders.execute.mockReturnValue(slow.promise);

        const opening = setup.presenter.init(setup.params);
        await vi.waitFor(() => expect(setup.referenceOptions.vm.folders.loading).toBe(true));
        slow.resolve([{ id: "f1", path: "/News" }]);
        await opening;
        await vi.waitFor(() => expect(setup.referenceOptions.vm.folders.loading).toBe(false));

        expect(setup.referenceOptions.vm.folders).toEqual({
            items: [{ id: "f1", path: "/News" }],
            loading: false,
            failed: false
        });
        expect(setup.listAppFolders.execute).toHaveBeenCalledTimes(1);
        expect(setup.listAppFolders.execute).toHaveBeenCalledWith({
            app: "cms",
            modelId: "article"
        });
    });

    it("shows the options banner when the list fails and loads it again on Try again", async () => {
        const setup = createEditorPresenterSetup();
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));
        setup.listAppFolders.execute.mockResolvedValueOnce(
            Result.fail(DomainError.from(new Error("down")))
        );

        await setup.presenter.init(setup.params);
        await vi.waitFor(() => expect(setup.referenceOptions.vm.folders.failed).toBe(true));

        expect(setup.presenter.vm.optionsBanner).toEqual({
            message: "Could not load the step options."
        });

        setup.listAppFolders.execute.mockResolvedValue(Result.ok([{ id: "f1", path: "/News" }]));
        await setup.presenter.retryOptions();

        expect(setup.referenceOptions.vm.folders.items).toEqual([{ id: "f1", path: "/News" }]);
        expect(setup.referenceOptions.vm.folders.failed).toBe(false);
        expect(setup.presenter.vm.optionsBanner).toBeNull();
    });

    it("does not load the list for a workflow without People steps until one is added", async () => {
        const setup = createEditorPresenterSetup();
        setup.getWorkflow.execute.mockResolvedValue(Result.ok(createEditorWorkflow({ steps: [] })));
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([{ id: "f1", path: "/News" }]));

        await setup.presenter.init(setup.params);
        expect(setup.listAppFolders.execute).not.toHaveBeenCalled();

        setup.presenter.addStep(0, "review");
        await vi.waitFor(() => expect(setup.listAppFolders.execute).toHaveBeenCalledTimes(1));
        await vi.waitFor(() => {
            expect(setup.referenceOptions.vm.folders.items).toEqual([{ id: "f1", path: "/News" }]);
        });
    });
});
