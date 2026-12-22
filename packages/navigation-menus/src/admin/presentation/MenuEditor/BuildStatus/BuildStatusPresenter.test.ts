import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { reaction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { MenuBuildLanguage } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { BuildStatusPresenter as Abstraction } from "./abstractions.js";
import type { BuildStatusStartInput } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatusPresenter.js";
import { BuildStatusState } from "./BuildStatusState.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { NotBuiltMember } from "~/admin/domain/NotBuiltReason.js";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    info: Mock;
    errorWithAction: Mock;
    infoWithAction: Mock;
    copyText: Mock;
}

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const BUILT_AT = "2026-12-04T10:00:00.000Z";

const LABELS: Record<string, string> = {
    "en-US": "English (US)",
    "de-DE": "Deutsch",
    "fr-FR": "Français"
};

const languageLabel = (code: string | null): string =>
    code === null ? "Any language" : Object.hasOwn(LABELS, code) ? LABELS[code] : code;

const language = (
    menuId: string,
    code: string | null,
    overrides: Partial<MenuBuildLanguage> = {}
): MenuBuildLanguage => ({
    menuId,
    language: code,
    builtAt: null,
    error: null,
    ...overrides
});

const createStatus = (overrides: Partial<MenuBuildStatus> = {}): MenuBuildStatus => ({
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [language("main", "en-US", { builtAt: BUILT_AT })],
    nodeIssues: {},
    targetTitles: {},
    ...overrides
});

const startInput = (
    status: MenuBuildStatus,
    overrides: Partial<BuildStatusStartInput> = {}
): BuildStatusStartInput => ({
    menuId: "main",
    groupId: "group-main",
    status,
    languageLabel,
    canEdit: true,
    hasPublished: true,
    latest: true,
    ...overrides
});

describe("BuildStatusState", () => {
    it("follows the build status priority", () => {
        const failed = language("main-de", "de-DE", { error: { message: "x", at: BUILT_AT } });
        expect(
            BuildStatusState.of(
                createStatus({ building: true, slugConflict: true, outdated: true }),
                "main"
            )
        ).toBe("building");
        expect(
            BuildStatusState.of(
                createStatus({
                    slugConflict: true,
                    outdated: true,
                    languages: [failed]
                }),
                "main"
            )
        ).toBe("identifierInUse");
        expect(
            BuildStatusState.of(createStatus({ outdated: true, languages: [failed] }), "main")
        ).toBe("failed");
        expect(BuildStatusState.of(createStatus({ outdated: true }), "main")).toBe("stopped");
        expect(BuildStatusState.of(createStatus(), "main")).toBe("live");
        expect(BuildStatusState.of(createStatus(), "main-de")).toBe("notBuilt");
    });
});

const member = (overrides: Partial<NotBuiltMember> = {}): NotBuiltMember => ({
    hasPublished: false,
    status: "draft",
    isCopy: false,
    syncMode: null,
    flagged: 0,
    duplicating: false,
    ...overrides
});

describe("BuildStatusPresenter", () => {
    let members: Record<string, NotBuiltMember>;
    let presenter: Abstraction.Interface;
    let getMenuBuildStatus: Mock;
    let rebuildMenu: Mock;
    let stopMenuBuild: Mock;
    let notifier: INotifierMocks;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;

    const setup = (next: MenuBuildStatus = createStatus()): void => {
        const container = new Container();
        getMenuBuildStatus = vi.fn(async () => Result.ok(next));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        rebuildMenu = vi.fn(async () => Result.ok(true));
        container.registerInstance(RebuildMenuUseCase, {
            execute: rebuildMenu
        } as unknown as RebuildMenuUseCase.Interface);
        stopMenuBuild = vi.fn(async () => Result.ok(true));
        container.registerInstance(StopMenuBuildUseCase, {
            execute: stopMenuBuild
        } as unknown as StopMenuBuildUseCase.Interface);
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        presenter = container.resolve(Abstraction);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            info: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        };
        members = {};
        presenter.attach({
            vm: null,
            notifier,
            updateNode: vi.fn(),
            notBuiltMembers: { member: (menuId: string) => members[menuId] ?? null }
        } as unknown as EditorHost);
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("kinds and tags", () => {
        it("shows the build time when live", () => {
            setup();
            presenter.start(startInput(createStatus()));

            expect(presenter.vm.kind).toBe("live");
            expect(presenter.vm.building).toBe(false);
            expect(presenter.vm.tag).toEqual({
                before: "Live · built ",
                time: BUILT_AT,
                after: ""
            });
        });

        it("has no tag while building", () => {
            setup();
            presenter.start(startInput(createStatus({ building: true })));

            expect(presenter.vm.kind).toBe("building");
            expect(presenter.vm.building).toBe(true);
            expect(presenter.vm.tag).toBeNull();
        });

        it("shows the identifier in use", () => {
            setup();
            presenter.start(startInput(createStatus({ slugConflict: true })));

            expect(presenter.vm.kind).toBe("identifierInUse");
            expect(presenter.vm.tag).toEqual({
                before: "Identifier in use",
                time: null,
                after: ""
            });
        });

        it("shows a stopped build and keeps it after a fresh start", () => {
            setup();
            const status = createStatus({ outdated: true, stopReason: "stopped" });
            presenter.start(startInput(status));
            expect(presenter.vm.kind).toBe("stopped");
            expect(presenter.vm.tag).toEqual({
                before: "Stopped · live menu not updated",
                time: null,
                after: ""
            });

            presenter.reset();
            presenter.start(startInput(status));
            expect(presenter.vm.kind).toBe("stopped");
        });

        it("shows a build that did not finish, with Rebuild", () => {
            setup();
            presenter.start(
                startInput(createStatus({ outdated: true, stopReason: "interrupted" }))
            );
            expect(presenter.vm.kind).toBe("stopped");
            expect(presenter.vm.tag).toEqual({
                before: "Build didn't finish · live menu not updated",
                time: null,
                after: ""
            });
            expect(presenter.vm.canRebuild).toBe(true);
        });

        it("shows Rebuild on a stopped build", () => {
            setup();
            presenter.start(startInput(createStatus({ outdated: true, stopReason: "stopped" })));
            expect(presenter.vm.canRebuild).toBe(true);
        });

        it("shows a menu that was never built", () => {
            setup();
            presenter.start(startInput(createStatus({ languages: [language("main", "en-US")] })));

            expect(presenter.vm.kind).toBe("notBuilt");
            expect(presenter.vm.tag).toEqual({ before: "Not built", time: null, after: "" });
        });

        it("lists failed languages by label and counts only built or failed languages", () => {
            setup();
            const error = { message: "Timed out.", at: BUILT_AT };
            presenter.start(
                startInput(
                    createStatus({
                        languages: [
                            language("main", "en-US", { builtAt: BUILT_AT }),
                            language("main-de", "de-DE", { builtAt: BUILT_AT }),
                            language("main-fr", "fr-FR", { builtAt: BUILT_AT, error }),
                            language("main-it", "it-IT")
                        ]
                    })
                )
            );

            const vm = presenter.vm;
            expect(vm.kind).toBe("failed");
            expect(vm.failedLabels).toEqual(["Français"]);
            expect(vm.liveCount).toBe(2);
            expect(vm.totalCount).toBe(3);
            expect(vm.tag).toEqual({
                before: "Français failed · 2 of 3 live",
                time: null,
                after: ""
            });
            expect(vm.languages).toEqual([
                {
                    menuId: "main",
                    label: "English (US)",
                    state: "live",
                    builtAt: BUILT_AT,
                    errorMessage: null,
                    text: "Live · built ",
                    reason: null
                },
                {
                    menuId: "main-de",
                    label: "Deutsch",
                    state: "live",
                    builtAt: BUILT_AT,
                    errorMessage: null,
                    text: "Live · built ",
                    reason: null
                },
                {
                    menuId: "main-fr",
                    label: "Français",
                    state: "failed",
                    builtAt: BUILT_AT,
                    errorMessage: "Timed out.",
                    text: "Failed: Timed out. The previous version stays live.",
                    reason: null
                },
                {
                    menuId: "main-it",
                    label: "it-IT",
                    state: "notBuilt",
                    builtAt: null,
                    errorMessage: null,
                    text: "Not built",
                    reason: null
                }
            ]);
        });

        it("explains the rebuild while languages fail and follows a refreshed status", async () => {
            const error = { message: "Timed out.", at: BUILT_AT };
            setup(createStatus());
            presenter.start(
                startInput(
                    createStatus({
                        languages: [
                            language("main", "en-US", { builtAt: BUILT_AT }),
                            language("main-de", "de-DE", { builtAt: BUILT_AT, error }),
                            language("main-fr", "fr-FR", { builtAt: BUILT_AT, error })
                        ]
                    })
                )
            );
            const seen: Array<string | null> = [];
            const dispose = reaction(
                () => presenter.vm.failedExplanation,
                value => seen.push(value),
                { fireImmediately: true }
            );

            await presenter.refresh();
            dispose();

            expect(seen).toEqual([
                "Rebuild runs the whole menu: it retries Deutsch, Français and rebuilds the live languages.",
                null
            ]);
        });

        it("gives the own menu and each not-built line the reason of its member", () => {
            setup();
            members = {
                main: member(),
                "main-de": member({ isCopy: true, syncMode: "draft" })
            };
            const status = createStatus({
                languages: [
                    language("main", "en-US"),
                    language("main-de", "de-DE"),
                    language("main-fr", "fr-FR", { builtAt: BUILT_AT })
                ]
            });
            presenter.start(startInput(status));

            const vm = presenter.vm;
            expect(vm.kind).toBe("notBuilt");
            expect(vm.notBuiltReason).toBe("Only published menus are built. Publish this menu.");
            expect(vm.languages.map(line => line.reason)).toEqual([
                "Only published menus are built. Publish this menu.",
                "Only published menus are built. Publish this copy, or switch it to a publishing sync mode.",
                null
            ]);
        });

        it("has no reason for a member the host does not know or when the menu is live", () => {
            setup();
            presenter.start(startInput(createStatus({ languages: [language("main", "en-US")] })));

            expect(presenter.vm.notBuiltReason).toBeNull();
            expect(presenter.vm.languages[0].reason).toBeNull();

            members = { main: member() };
            presenter.start(startInput(createStatus()));
            expect(presenter.vm.kind).toBe("live");
            expect(presenter.vm.notBuiltReason).toBeNull();
            expect(presenter.vm.languages[0].reason).toBeNull();
        });

        it("follows a refreshed status: stopped, then an identifier in use", async () => {
            const stopped = createStatus({
                outdated: true,
                languages: [language("main", "en-US")]
            });
            setup(stopped);
            members = { main: member({ hasPublished: true }) };
            presenter.start(startInput(createStatus({ languages: [language("main", "en-US")] })));
            expect(presenter.vm.languages[0].reason).toBe(
                "Waiting for the first build. Rebuild if this stays."
            );

            await presenter.refresh();

            expect(presenter.vm.kind).toBe("stopped");
            expect(presenter.vm.notBuiltReason).toBeNull();
            expect(presenter.vm.languages[0].reason).toBe(
                "The last build stopped before this menu was built. Rebuild it."
            );

            getMenuBuildStatus.mockResolvedValueOnce(
                Result.ok(
                    createStatus({ slugConflict: true, languages: [language("main", "en-US")] })
                )
            );
            await presenter.refresh();

            expect(presenter.vm.languages[0].reason).toBe(
                "The identifier is in use by another menu, so nothing is built. Change the identifier."
            );
        });

        it("is empty after reset", () => {
            setup();
            presenter.start(startInput(createStatus({ building: true })));
            presenter.reset();

            expect(presenter.vm.building).toBe(false);
            expect(presenter.vm.tag).toBeNull();
            expect(presenter.vm.languages).toEqual([]);
        });
    });

    describe("build messages", () => {
        it("reads the status once when the group's build ends", async () => {
            setup(createStatus());
            presenter.start(startInput(createStatus({ building: true })));

            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(getMenuBuildStatus).toHaveBeenCalledWith("main");
            expect(presenter.vm.building).toBe(false);
            expect(presenter.vm.kind).toBe("live");
        });

        it("reads the status even when this tab does not show it building", async () => {
            const rebuilt = createStatus({
                languages: [language("main", "en-US", { builtAt: "2026-12-06T09:00:00.000Z" })]
            });
            setup(rebuilt);
            presenter.start(startInput(createStatus()));

            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(presenter.vm.languages[0].builtAt).toBe("2026-12-06T09:00:00.000Z");
        });

        it("ignores a message for another group", async () => {
            setup();
            presenter.start(startInput(createStatus({ building: true })));

            buildMessages.received("group-other");
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("stops listening after reset and after dispose", async () => {
            setup();
            presenter.start(startInput(createStatus()));
            presenter.reset();
            buildMessages.received("group-main");

            presenter.start(startInput(createStatus()));
            presenter.dispose();
            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("listens once after a start that follows another start", async () => {
            setup();
            presenter.start(startInput(createStatus()));
            presenter.start(startInput(createStatus()));

            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
        });
    });

    describe("fallback read", () => {
        it("reads again after 60 s while building and stops when not building", async () => {
            setup(createStatus({ building: true }));
            presenter.start(startInput(createStatus({ building: true })));

            await vi.advanceTimersByTimeAsync(59_999);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(0);
            await vi.advanceTimersByTimeAsync(1);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(getMenuBuildStatus).toHaveBeenCalledWith("main");

            getMenuBuildStatus.mockImplementation(async () => Result.ok(createStatus()));
            await vi.advanceTimersByTimeAsync(60_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
            expect(presenter.vm.building).toBe(false);
            expect(presenter.vm.kind).toBe("live");

            await vi.advanceTimersByTimeAsync(240_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
        });

        it("does not read when not building", async () => {
            setup();
            presenter.start(startInput(createStatus()));

            await vi.advanceTimersByTimeAsync(240_000);
            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("starts the 60 s again after a message read that still says building", async () => {
            setup(createStatus({ building: true }));
            presenter.start(startInput(createStatus({ building: true })));

            await vi.advanceTimersByTimeAsync(30_000);
            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);

            await vi.advanceTimersByTimeAsync(59_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            await vi.advanceTimersByTimeAsync(1000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
        });

        it("stops after reset", async () => {
            setup(createStatus({ building: true }));
            presenter.start(startInput(createStatus({ building: true })));
            presenter.reset();

            await vi.advanceTimersByTimeAsync(240_000);
            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("stops after dispose", async () => {
            setup(createStatus({ building: true }));
            presenter.start(startInput(createStatus({ building: true })));
            presenter.dispose();

            await vi.advanceTimersByTimeAsync(240_000);
            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("reads again after a start that follows a dispose", async () => {
            setup(createStatus({ building: true }));
            presenter.start(startInput(createStatus({ building: true })));
            presenter.dispose();
            presenter.reset();
            presenter.start(startInput(createStatus({ building: true })));

            await vi.advanceTimersByTimeAsync(60_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);

            await presenter.refresh();
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
        });

        it("keeps the fallback after a failed read while building", async () => {
            setup();
            getMenuBuildStatus.mockImplementation(async () =>
                Result.fail(new DomainError({ message: "Network error." }))
            );
            presenter.start(startInput(createStatus({ building: true })));

            await vi.advanceTimersByTimeAsync(60_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(presenter.vm.building).toBe(true);

            await vi.advanceTimersByTimeAsync(60_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
        });
    });

    describe("rebuild and stop", () => {
        it("rebuilds and shows building at once, without a read", async () => {
            setup();
            presenter.start(startInput(createStatus()));

            await presenter.rebuild();

            expect(rebuildMenu).toHaveBeenCalledWith("main");
            expect(presenter.vm.building).toBe(true);
            expect(presenter.vm.kind).toBe("building");
            expect(getMenuBuildStatus).not.toHaveBeenCalled();

            await vi.advanceTimersByTimeAsync(60_000);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
        });

        it("keeps building when a read that was already in flight lands after the mark", async () => {
            setup(createStatus());
            const read = deferred<Result<MenuBuildStatus, DomainError>>();
            presenter.start(startInput(createStatus()));
            getMenuBuildStatus.mockReturnValueOnce(read.promise);

            buildMessages.received("group-main");
            await presenter.rebuild();
            read.resolve(Result.ok(createStatus()));
            await vi.advanceTimersByTimeAsync(0);

            expect(presenter.vm.building).toBe(true);
            expect(presenter.vm.kind).toBe("building");
        });

        it("stops then reads the status", async () => {
            setup(createStatus({ outdated: true }));
            presenter.start(startInput(createStatus({ building: true })));

            await presenter.stop();

            expect(stopMenuBuild).toHaveBeenCalledWith("main");
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(stopMenuBuild.mock.invocationCallOrder[0]).toBeLessThan(
                getMenuBuildStatus.mock.invocationCallOrder[0]
            );
            expect(presenter.vm.kind).toBe("stopped");
        });

        it("is refused without canEdit", async () => {
            setup();
            presenter.start(startInput(createStatus(), { canEdit: false }));

            expect(presenter.vm.canRebuild).toBe(false);
            expect(presenter.vm.canStop).toBe(false);
            expect(presenter.vm.rebuildDisabledReason).toBe(
                "You are not allowed to rebuild menus."
            );

            await presenter.rebuild();
            await presenter.stop();
            expect(rebuildMenu).not.toHaveBeenCalled();
            expect(stopMenuBuild).not.toHaveBeenCalled();
            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("sends a rebuild error to the notifier and resolves", async () => {
            setup();
            rebuildMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Build queue unavailable." }))
            );
            presenter.start(startInput(createStatus()));

            await expect(presenter.rebuild()).resolves.toBeUndefined();

            expect(notifier.error).toHaveBeenCalledWith("Build queue unavailable.");
            expect(presenter.vm.building).toBe(false);
        });

        it("keeps the read of an early build message when the rebuild resolves after it", async () => {
            setup(createStatus());
            const write = deferred<Result<boolean, DomainError>>();
            rebuildMenu.mockReturnValueOnce(write.promise);
            presenter.start(startInput(createStatus()));

            const rebuilding = presenter.rebuild();
            expect(presenter.vm.building).toBe(true);
            buildMessages.received("group-main");
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.building).toBe(false);
            write.resolve(Result.ok(true));
            await rebuilding;

            expect(presenter.vm.building).toBe(false);
        });

        it("takes the building mark back with a read when the rebuild fails", async () => {
            setup(createStatus());
            rebuildMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Build queue unavailable." }))
            );
            presenter.start(startInput(createStatus()));

            await presenter.rebuild();
            await vi.advanceTimersByTimeAsync(0);

            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            expect(presenter.vm.building).toBe(false);
        });

        it("sends a stop error to the notifier and resolves", async () => {
            setup(createStatus({ building: true }));
            stopMenuBuild.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Stop failed." }))
            );
            presenter.start(startInput(createStatus({ building: true })));

            await expect(presenter.stop()).resolves.toBeUndefined();

            expect(notifier.error).toHaveBeenCalledWith("Stop failed.");
            expect(presenter.vm.building).toBe(true);
        });

        it("does not read or poll after dispose when a rebuild was running", async () => {
            setup(createStatus({ building: true }));
            const write = deferred<Result<boolean, DomainError>>();
            rebuildMenu.mockReturnValueOnce(write.promise);
            presenter.start(startInput(createStatus()));

            const rebuilding = presenter.rebuild();
            presenter.dispose();
            write.resolve(Result.ok(true));
            await rebuilding;
            await vi.advanceTimersByTimeAsync(20000);

            expect(getMenuBuildStatus).not.toHaveBeenCalled();
        });

        it("is refused without a published revision until a publish", async () => {
            setup();
            presenter.start(startInput(createStatus(), { hasPublished: false }));

            expect(presenter.vm.canRebuild).toBe(false);
            expect(presenter.vm.canStop).toBe(true);
            expect(presenter.vm.rebuildDisabledReason).toBe("Publish the menu first.");

            await presenter.rebuild();
            expect(rebuildMenu).not.toHaveBeenCalled();
            expect(getMenuBuildStatus).not.toHaveBeenCalled();

            presenter.setHasPublished(true);

            expect(presenter.vm.canRebuild).toBe(true);
            expect(presenter.vm.rebuildDisabledReason).toBeNull();
            await presenter.rebuild();
            expect(rebuildMenu).toHaveBeenCalledWith("main");
        });

        it("gives the permission reason before the unpublished one", () => {
            setup();
            presenter.start(startInput(createStatus(), { canEdit: false, hasPublished: false }));

            expect(presenter.vm.rebuildDisabledReason).toBe(
                "You are not allowed to rebuild menus."
            );
        });

        it("is allowed with canEdit", () => {
            setup();
            presenter.start(startInput(createStatus()));

            expect(presenter.vm.canRebuild).toBe(true);
            expect(presenter.vm.canStop).toBe(true);
            expect(presenter.vm.rebuildDisabledReason).toBeNull();
        });
    });

    describe("details and node issues", () => {
        it("opens and closes the details", () => {
            setup();
            presenter.start(startInput(createStatus()));

            presenter.openDetails();
            expect(presenter.vm.detailsOpen).toBe(true);
            presenter.closeDetails();
            expect(presenter.vm.detailsOpen).toBe(false);
        });

        it("shows node issues only for the latest revision", () => {
            setup();
            const nodeIssues = { a: [{ code: "notLive" }] };
            presenter.start(startInput(createStatus({ nodeIssues })));
            expect(presenter.vm.nodeIssues).toEqual(nodeIssues);

            presenter.start(startInput(createStatus({ nodeIssues }), { latest: false }));
            expect(presenter.vm.nodeIssues).toEqual({});
        });
    });
});
