import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";
import { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import { NavigationMenuLanguageTakenError } from "~/admin/domain/errors.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { LanguageCopiesPresenter as Abstraction } from "./abstractions.js";
import { LanguageCopiesPresenter } from "./LanguageCopiesPresenter.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

interface ISetupOptions {
    copies?: Mock;
    create?: Mock;
    preview?: Mock;
    changeMode?: Mock;
    sync?: Mock;
    sourceChanges?: Mock;
    detach?: Mock;
    canEdit?: boolean;
    canPublish?: boolean;
    canCreate?: boolean;
    /** `null` registers no languages use case. */
    languages?: LanguageDto[] | null;
    /** Replaces the languages use case's `execute`. */
    listLanguages?: Mock;
}

interface IListenerOptions {
    dirty?: string[];
    saving?: boolean;
}

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
};

const LANGUAGES: LanguageDto[] = [
    { id: "en", code: "en", name: "English" },
    { id: "de", code: "de", name: "German" },
    { id: "fr", code: "fr", name: "French" },
    { id: "it", code: "it", name: "Italian" }
];

const copyItem = (patch: Partial<MenuCopyItem> = {}): MenuCopyItem => {
    return {
        menuId: "copy-de",
        title: "Main",
        language: "de",
        status: "draft",
        syncMode: "draft",
        sourceHasChanges: false,
        syncPending: false,
        syncRecommended: false,
        publishPending: false,
        flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
        syncError: null,
        ...patch
    };
};

const copiesData = (copies: MenuCopyItem[], rootMenuId = "menu-1"): MenuCopiesData => {
    return {
        rootMenuId,
        root: { menuId: rootMenuId, title: "Main", language: "en", status: "published" },
        copies
    };
};

const DATA = copiesData([
    copyItem({ menuId: "copy-fr", language: "fr" }),
    copyItem({ menuId: "copy-de", language: "de", sourceHasChanges: true })
]);

const PREVIEW: MenuCopyPreview = {
    nodes: 40,
    mapped: 31,
    missingTranslation: 9,
    needsTranslation: 40,
    languageTaken: false
};

const writeResult = (menuId: string): MenuWriteResult => {
    return {
        menu: { menuId },
        token: {},
        warnings: [],
        syncModeChanged: null
    } as unknown as MenuWriteResult;
};

const record = (syncMode: string): MenuRecordData => {
    return { menuId: "copy-de", groupId: "menu-1", source: "menu-1", syncMode };
};

const DETACHED_GROUP: MenuGroupData = {
    groupId: "group-de",
    rootMenuId: "copy-de",
    slug: "main-de",
    duplicating: false,
    slugLocked: false
};

const CHANGES: MenuSourceChange[] = [
    {
        kind: "added",
        sourceNodeId: "n1",
        nodeId: null,
        title: "Blog",
        settings: null,
        fieldLabels: null
    }
];

const listenerFor = (options: IListenerOptions = {}) => {
    const dirty = options.dirty ?? [];
    return {
        copiesRead: vi.fn(),
        copiesChanged: vi.fn(),
        copyDetached: vi.fn(),
        hasUnsavedChanges: vi.fn((menuId: string) => dirty.includes(menuId)),
        isSaving: vi.fn(() => options.saving ?? false)
    } satisfies Abstraction.Listener;
};

const setup = (options: ISetupOptions = {}) => {
    const copies = options.copies ?? vi.fn(async () => Result.ok(DATA));
    const create = options.create ?? vi.fn(async () => Result.ok(writeResult("copy-it")));
    const preview = options.preview ?? vi.fn(async () => Result.ok(PREVIEW));
    const changeMode =
        options.changeMode ??
        vi.fn(async (_menuId: string, syncMode: string) => Result.ok(record(syncMode)));
    const sync = options.sync ?? vi.fn(async () => Result.ok(undefined));
    const sourceChanges = options.sourceChanges ?? vi.fn(async () => Result.ok(CHANGES));
    const detach = options.detach ?? vi.fn(async () => Result.ok(DETACHED_GROUP));
    const container = new Container();
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detach
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.register(DetachCopyPresenter);
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: copies
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(CreateMenuCopyUseCase, {
        execute: create
    } as unknown as CreateMenuCopyUseCase.Interface);
    container.registerInstance(PreviewMenuCopyUseCase, {
        execute: preview
    } as unknown as PreviewMenuCopyUseCase.Interface);
    container.registerInstance(ChangeMenuSyncModeUseCase, {
        execute: changeMode
    } as unknown as ChangeMenuSyncModeUseCase.Interface);
    container.registerInstance(SyncMenuCopyUseCase, {
        execute: sync
    } as unknown as SyncMenuCopyUseCase.Interface);
    container.registerInstance(GetMenuSourceChangesUseCase, {
        execute: sourceChanges
    } as unknown as GetMenuSourceChangesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => options.canEdit ?? true),
        canCreate: vi.fn(() => options.canCreate ?? true),
        canDelete: vi.fn(() => true),
        canPublish: vi.fn(() => options.canPublish ?? true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.register(MenuBuildMessages).inSingletonScope();
    const languages = options.languages === undefined ? LANGUAGES : options.languages;
    if (options.listLanguages) {
        container.registerInstance(ListLanguagesUseCase, {
            execute: options.listLanguages
        } as unknown as ListLanguagesUseCase.Interface);
    } else if (languages) {
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.ok(languages))
        } as unknown as ListLanguagesUseCase.Interface);
    }
    container.register(LanguageCopiesPresenter);
    const presenter = container.resolve(Abstraction);
    const buildMessages = container.resolve(MenuBuildMessagesAbstraction);
    return {
        presenter,
        buildMessages,
        copies,
        create,
        preview,
        changeMode,
        sync,
        sourceChanges,
        detach
    };
};

const settle = async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
};

const lineOf = (presenter: Abstraction.Interface, menuId: string) => {
    const line = presenter.vm.copies.find(copy => copy.menuId === menuId);
    if (!line) {
        throw new Error(`No line ${menuId}.`);
    }
    return line;
};

describe("LanguageCopiesPresenter", () => {
    describe("reading", () => {
        it("reads the copies once per open and tells the listener copiesRead only", async () => {
            const { presenter, copies } = setup();
            const listener = listenerFor();

            presenter.open({ menuId: "menu-1", listener });
            expect(presenter.vm.open).toBe(true);
            expect(presenter.vm.loading).toBe(true);
            await settle();

            expect(copies).toHaveBeenCalledTimes(1);
            expect(copies).toHaveBeenCalledWith("menu-1");
            expect(listener.copiesRead).toHaveBeenCalledTimes(1);
            expect(listener.copiesRead).toHaveBeenCalledWith(DATA);
            expect(listener.copiesChanged).not.toHaveBeenCalled();
            expect(presenter.vm.loading).toBe(false);
        });

        it("shows the original and the copies sorted by language label", async () => {
            const { presenter } = setup();
            presenter.open({ menuId: "copy-de", listener: null });
            await settle();

            expect(presenter.vm.root).toEqual({
                menuId: "menu-1",
                label: "English · original",
                title: "Main",
                status: { text: "Published", variant: "success-light" }
            });
            expect(presenter.vm.copies.map(copy => copy.languageLabel)).toEqual([
                "French",
                "German"
            ]);
        });

        it("shows the language code without the languages use case", async () => {
            const { presenter } = setup({ languages: null });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            expect(presenter.vm.root?.label).toBe("en · original");
            expect(presenter.vm.copies.map(copy => copy.languageLabel)).toEqual(["de", "fr"]);
        });

        it("shows a failed read", async () => {
            const { presenter } = setup({
                copies: vi.fn(async () => Result.fail(new DomainError({ message: "Nope." })))
            });
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            expect(presenter.vm.loadError).toBe("Nope.");
            expect(presenter.vm.root).toBeNull();
            expect(listener.copiesRead).not.toHaveBeenCalled();
        });

        it("drops the first menu's answer when reopened for another menu", async () => {
            const first = deferred<Result<MenuCopiesData, DomainError>>();
            const other = copiesData([copyItem({ menuId: "copy-other" })], "menu-2");
            const copies = vi.fn((menuId: string) => {
                if (menuId === "menu-1") {
                    return first.promise;
                }
                return Promise.resolve(Result.ok(other));
            });
            const { presenter } = setup({ copies });
            const firstListener = listenerFor();
            const secondListener = listenerFor();

            presenter.open({ menuId: "menu-1", listener: firstListener });
            presenter.open({ menuId: "menu-2", listener: secondListener });
            await settle();
            first.resolve(Result.ok(DATA));
            await settle();

            expect(presenter.vm.root?.menuId).toBe("menu-2");
            expect(presenter.vm.copies.map(copy => copy.menuId)).toEqual(["copy-other"]);
            expect(firstListener.copiesRead).not.toHaveBeenCalled();
            expect(secondListener.copiesRead).toHaveBeenCalledTimes(1);
        });

        it("drops an answer that arrives after close", async () => {
            const first = deferred<Result<MenuCopiesData, DomainError>>();
            const { presenter } = setup({ copies: vi.fn(() => first.promise) });
            const listener = listenerFor();

            presenter.open({ menuId: "menu-1", listener });
            presenter.close();
            first.resolve(Result.ok(DATA));
            await settle();

            expect(presenter.vm.open).toBe(false);
            expect(presenter.vm.root).toBeNull();
            expect(listener.copiesRead).not.toHaveBeenCalled();
        });

        it("re-reads once when the root's group build ends, not for another group", async () => {
            const { presenter, buildMessages, copies } = setup();
            const listener = listenerFor();
            presenter.open({ menuId: "copy-de", listener });
            await settle();

            buildMessages.received("other-group");
            await settle();
            expect(copies).toHaveBeenCalledTimes(1);

            buildMessages.received("menu-1");
            expect(presenter.vm.loading).toBe(false);
            await settle();

            expect(copies).toHaveBeenCalledTimes(2);
            expect(copies).toHaveBeenLastCalledWith("copy-de");
            expect(listener.copiesRead).toHaveBeenCalledTimes(2);
            expect(listener.copiesChanged).not.toHaveBeenCalled();
        });

        it("does not re-read after close or dispose", async () => {
            const { presenter, buildMessages, copies } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            presenter.close();
            buildMessages.received("menu-1");
            await settle();
            expect(copies).toHaveBeenCalledTimes(1);

            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            presenter.dispose();
            buildMessages.received("menu-1");
            await settle();

            expect(copies).toHaveBeenCalledTimes(2);
        });
    });

    describe("sync mode", () => {
        it("sends one write, updates the line and calls copiesChanged with the patched data", async () => {
            const { presenter, changeMode } = setup();
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            await presenter.setSyncMode("copy-de", "manual");

            expect(changeMode).toHaveBeenCalledTimes(1);
            expect(changeMode).toHaveBeenCalledWith("copy-de", "manual");
            expect(lineOf(presenter, "copy-de").syncMode).toBe("manual");
            expect(lineOf(presenter, "copy-de").syncModeDescription).toBe(
                "Nothing happens automatically. Use Sync now."
            );
            expect(listener.copiesChanged).toHaveBeenCalledTimes(1);
            const changed: MenuCopiesData = listener.copiesChanged.mock.calls[0][0];
            expect(changed.copies.find(copy => copy.menuId === "copy-de")?.syncMode).toBe("manual");
            expect(changed.copies.find(copy => copy.menuId === "copy-fr")?.syncMode).toBe("draft");
            expect(listener.copiesRead).toHaveBeenCalledTimes(1);
        });

        it("keeps the old mode and shows the error on failure", async () => {
            const { presenter } = setup({
                changeMode: vi.fn(async () => Result.fail(new DomainError({ message: "Refused." })))
            });
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            await presenter.setSyncMode("copy-de", "manual");

            const line = lineOf(presenter, "copy-de");
            expect(line.syncMode).toBe("draft");
            expect(line.actionError).toBe("Refused.");
            expect(line.busy).toBe(false);
            expect(listener.copiesChanged).not.toHaveBeenCalled();
        });

        it("is busy while the write runs", async () => {
            const write = deferred<Result<MenuRecordData, DomainError>>();
            const { presenter } = setup({ changeMode: vi.fn(() => write.promise) });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            const pending = presenter.setSyncMode("copy-de", "manual");
            expect(lineOf(presenter, "copy-de").busy).toBe(true);
            expect(lineOf(presenter, "copy-de").syncing).toBe(false);
            write.resolve(Result.ok(record("manual")));
            await pending;

            expect(lineOf(presenter, "copy-de").busy).toBe(false);
        });

        it("sends no write into a publishing mode without canPublish", async () => {
            const { presenter, changeMode } = setup({ canPublish: false });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            await presenter.setSyncMode("copy-de", "publish");

            expect(changeMode).not.toHaveBeenCalled();
            const line = lineOf(presenter, "copy-de");
            expect(line.syncModeNote).toBe("You can't publish menus, so publishing modes are off.");
            expect(
                line.syncModeSelectOptions.filter(item => item.disabled).map(item => item.value)
            ).toEqual(["publish", "publishWhenTranslated"]);
        });

        it("sends no write without canEdit", async () => {
            const { presenter, changeMode } = setup({ canEdit: false });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            await presenter.setSyncMode("copy-de", "manual");

            expect(changeMode).not.toHaveBeenCalled();
            expect(lineOf(presenter, "copy-de").syncModeDisabled).toBe(true);
        });

        it("on the host's dirty copy allows manual and draft, not a publishing mode", async () => {
            const { presenter, changeMode } = setup();
            presenter.open({ menuId: "copy-de", listener: listenerFor({ dirty: ["copy-de"] }) });
            await settle();

            const dirtyLine = lineOf(presenter, "copy-de");
            expect(dirtyLine.syncNowDisabledReason).toBe("Save or discard your changes first.");
            expect(dirtyLine.syncModeNote).toBe("Publishing modes need your changes saved first.");
            expect(lineOf(presenter, "copy-fr").syncNowDisabledReason).toBeNull();
            expect(dirtyLine.syncModeSelectOptions.map(option => option.value)).toEqual([
                "manual",
                "draft",
                "publish",
                "publishWhenTranslated"
            ]);
            expect(dirtyLine.blockedSyncModes).toEqual(["publish", "publishWhenTranslated"]);

            await presenter.setSyncMode("copy-de", "publish");
            expect(changeMode).not.toHaveBeenCalled();

            await presenter.setSyncMode("copy-de", "manual");
            expect(changeMode).toHaveBeenCalledWith("copy-de", "manual");
        });

        it("drops a write answer that arrives after close", async () => {
            const write = deferred<Result<MenuRecordData, DomainError>>();
            const { presenter } = setup({ changeMode: vi.fn(() => write.promise) });
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            const pending = presenter.setSyncMode("copy-de", "manual");
            presenter.close();
            write.resolve(Result.ok(record("manual")));
            await pending;

            expect(listener.copiesChanged).not.toHaveBeenCalled();
            expect(presenter.vm.copies).toEqual([]);
        });
    });

    describe("writes over an in-flight re-read", () => {
        const withInFlightReRead = async () => {
            const reRead = deferred<Result<MenuCopiesData, DomainError>>();
            const copies = vi
                .fn()
                .mockResolvedValueOnce(Result.ok(DATA))
                .mockReturnValueOnce(reRead.promise)
                .mockResolvedValue(Result.ok(DATA));
            const context = setup({ copies });
            const listener = listenerFor();
            context.presenter.open({ menuId: "menu-1", listener });
            await settle();
            context.buildMessages.received("menu-1");
            return { ...context, listener, reRead };
        };

        it("keeps a mode change when an older re-read answers after it", async () => {
            const { presenter, buildMessages, listener, reRead } = await withInFlightReRead();

            await presenter.setSyncMode("copy-de", "manual");
            reRead.resolve(Result.ok(DATA));
            await settle();

            expect(lineOf(presenter, "copy-de").syncMode).toBe("manual");
            const read: MenuCopiesData = listener.copiesRead.mock.calls[1][0];
            expect(read.copies.find(copy => copy.menuId === "copy-de")?.syncMode).toBe("manual");

            // A read started after the write is the server's truth again.
            buildMessages.received("menu-1");
            await settle();
            expect(lineOf(presenter, "copy-de").syncMode).toBe("draft");
        });

        it("keeps a requested sync when an older re-read answers after it", async () => {
            const { presenter, sync, reRead } = await withInFlightReRead();

            await presenter.syncNow("copy-de");
            reRead.resolve(Result.ok(DATA));
            await settle();

            expect(lineOf(presenter, "copy-de").syncNowDisabledReason).toBe(
                "A sync is already requested."
            );
            await presenter.syncNow("copy-de");
            expect(sync).toHaveBeenCalledTimes(1);
        });
    });

    describe("while the host saves", () => {
        it("disables create and refuses every write", async () => {
            const { presenter, sync, changeMode, create } = setup();
            presenter.open({ menuId: "menu-1", listener: listenerFor({ saving: true }) });
            await settle();

            expect(presenter.vm.createDisabledReason).toBe("Wait for the save to finish.");
            presenter.openCreate();
            expect(presenter.vm.create).toBeNull();

            await presenter.syncNow("copy-de");
            await presenter.setSyncMode("copy-de", "manual");
            presenter.openDetach("copy-de");

            expect(sync).not.toHaveBeenCalled();
            expect(changeMode).not.toHaveBeenCalled();
            expect(create).not.toHaveBeenCalled();
            expect(presenter.detach.vm.open).toBe(false);
        });
    });

    describe("sync now", () => {
        it("requests a sync and marks the line pending", async () => {
            const { presenter, sync } = setup();
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            await presenter.syncNow("copy-de");

            expect(sync).toHaveBeenCalledTimes(1);
            expect(sync).toHaveBeenCalledWith("copy-de");
            const line = lineOf(presenter, "copy-de");
            expect(line.syncNowDisabledReason).toBe("A sync is already requested.");
            expect(line.tags.map(tag => tag.text)).toContain("Sync requested");
            expect(listener.copiesChanged).not.toHaveBeenCalled();

            await presenter.syncNow("copy-de");
            expect(sync).toHaveBeenCalledTimes(1);
        });

        it("is syncing while the request runs, on success and on failure", async () => {
            const write = deferred<Result<undefined, DomainError>>();
            const { presenter } = setup({ sync: vi.fn(() => write.promise) });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            const pending = presenter.syncNow("copy-de");
            expect(lineOf(presenter, "copy-de").syncing).toBe(true);
            write.resolve(Result.ok(undefined));
            await pending;
            expect(lineOf(presenter, "copy-de").syncing).toBe(false);

            const failing = deferred<Result<undefined, DomainError>>();
            const second = setup({ sync: vi.fn(() => failing.promise) });
            second.presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            const again = second.presenter.syncNow("copy-de");
            expect(lineOf(second.presenter, "copy-de").syncing).toBe(true);
            failing.resolve(Result.fail(new DomainError({ message: "Busy." })));
            await again;
            expect(lineOf(second.presenter, "copy-de").syncing).toBe(false);
        });

        it("shows the failure on the line", async () => {
            const { presenter } = setup({
                sync: vi.fn(async () => Result.fail(new DomainError({ message: "Busy." })))
            });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            await presenter.syncNow("copy-de");

            expect(lineOf(presenter, "copy-de").actionError).toBe("Busy.");
            expect(lineOf(presenter, "copy-de").syncNowDisabledReason).toBeNull();
        });

        it("sends nothing without canEdit or on the host's dirty copy", async () => {
            const noEdit = setup({ canEdit: false });
            noEdit.presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            await noEdit.presenter.syncNow("copy-de");
            expect(noEdit.sync).not.toHaveBeenCalled();
            expect(lineOf(noEdit.presenter, "copy-de").syncNowDisabledReason).toBe(
                "You are not allowed to edit menus."
            );

            const dirty = setup();
            dirty.presenter.open({
                menuId: "copy-de",
                listener: listenerFor({ dirty: ["copy-de"] })
            });
            await settle();
            await dirty.presenter.syncNow("copy-de");
            expect(dirty.sync).not.toHaveBeenCalled();
        });
    });

    describe("what changed", () => {
        it("has no changes item without changes in the original", async () => {
            const { presenter, sourceChanges } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            expect(lineOf(presenter, "copy-fr").changes).toBeNull();
            presenter.toggleChanges("copy-fr", true);
            await settle();
            expect(sourceChanges).not.toHaveBeenCalled();
        });

        it("loads on the first open only, not on reopen of the item", async () => {
            const { presenter, sourceChanges } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            expect(sourceChanges).not.toHaveBeenCalled();

            presenter.toggleChanges("copy-de", true);
            expect(lineOf(presenter, "copy-de").changes?.loading).toBe(true);
            await settle();

            expect(sourceChanges).toHaveBeenCalledTimes(1);
            expect(sourceChanges).toHaveBeenCalledWith("copy-de");
            expect(lineOf(presenter, "copy-de").changes).toEqual({
                title: "What changed in English since the last sync",
                open: true,
                loading: false,
                loaded: true,
                error: null,
                items: [
                    {
                        key: "n1:",
                        title: "Blog",
                        description: null,
                        tags: [{ text: "Added", variant: "success-light", tooltip: null }]
                    }
                ]
            });

            presenter.toggleChanges("copy-de", false);
            expect(lineOf(presenter, "copy-de").changes?.open).toBe(false);
            presenter.toggleChanges("copy-de", true);
            await settle();

            expect(sourceChanges).toHaveBeenCalledTimes(1);
            expect(lineOf(presenter, "copy-de").changes?.items).toHaveLength(1);
        });

        it("shows a failed changes read", async () => {
            const { presenter } = setup({
                sourceChanges: vi.fn(async () =>
                    Result.fail(new DomainError({ message: "No source." }))
                )
            });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            presenter.toggleChanges("copy-de", true);
            await settle();

            expect(lineOf(presenter, "copy-de").changes?.error).toBe("No source.");
        });

        it("drops a changes answer when the drawer closed meanwhile", async () => {
            const answer = deferred<Result<MenuSourceChange[], DomainError>>();
            const { presenter } = setup({ sourceChanges: vi.fn(() => answer.promise) });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            presenter.toggleChanges("copy-de", true);
            presenter.close();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            answer.resolve(Result.ok(CHANGES));
            await settle();

            expect(lineOf(presenter, "copy-de").changes).toEqual({
                title: "What changed in English since the last sync",
                open: false,
                loading: false,
                loaded: false,
                error: null,
                items: []
            });
        });

        it("drops a changes answer requested before a re-read answered", async () => {
            const reRead = deferred<Result<MenuCopiesData, DomainError>>();
            const copies = vi
                .fn()
                .mockResolvedValueOnce(Result.ok(DATA))
                .mockReturnValueOnce(reRead.promise);
            const first = deferred<Result<MenuSourceChange[], DomainError>>();
            const second = deferred<Result<MenuSourceChange[], DomainError>>();
            const sourceChanges = vi
                .fn()
                .mockReturnValueOnce(first.promise)
                .mockReturnValueOnce(second.promise);
            const { presenter, buildMessages } = setup({ copies, sourceChanges });
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            buildMessages.received("menu-1");
            presenter.toggleChanges("copy-de", true);
            reRead.resolve(Result.ok(DATA));
            await settle();
            presenter.toggleChanges("copy-de", true);
            first.resolve(Result.ok(CHANGES));
            await settle();

            expect(lineOf(presenter, "copy-de").changes?.loading).toBe(true);
            expect(lineOf(presenter, "copy-de").changes?.items).toEqual([]);

            second.resolve(
                Result.ok([
                    {
                        kind: "removed",
                        sourceNodeId: "n9",
                        nodeId: "c9",
                        title: "Old",
                        settings: null,
                        fieldLabels: null
                    }
                ])
            );
            await settle();
            expect(lineOf(presenter, "copy-de").changes?.items).toEqual([
                {
                    key: "n9:c9",
                    title: "Old",
                    description: null,
                    tags: [{ text: "Removed", variant: "destructive-light", tooltip: null }]
                }
            ]);
        });

        it("a re-read closes the items and drops the loaded changes", async () => {
            const { presenter, buildMessages, sourceChanges } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            presenter.toggleChanges("copy-de", true);
            await settle();

            buildMessages.received("menu-1");
            await settle();

            expect(lineOf(presenter, "copy-de").changes).toEqual({
                title: "What changed in English since the last sync",
                open: false,
                loading: false,
                loaded: false,
                error: null,
                items: []
            });
            presenter.toggleChanges("copy-de", true);
            await settle();
            expect(sourceChanges).toHaveBeenCalledTimes(2);
        });
    });

    describe("create", () => {
        const openCreate = async (options: ISetupOptions = {}) => {
            const context = setup(options);
            const listener = listenerFor();
            context.presenter.open({ menuId: "copy-de", listener });
            await settle();
            context.presenter.openCreate();
            return { ...context, listener };
        };

        it("offers the languages without the original's and the copies'", async () => {
            const { presenter } = await openCreate();

            expect(presenter.vm.create?.languageOptions).toEqual([
                { code: "it", label: "Italian" }
            ]);
            expect(presenter.vm.create?.noLanguages).toBe(false);
            expect(presenter.vm.create?.language).toBeNull();
            expect(presenter.vm.create?.canSubmit).toBe(false);
        });

        it("gives the language select its options and the created toast text", async () => {
            const { presenter } = await openCreate();

            expect(presenter.vm.create?.languageSelectOptions).toEqual([
                { label: "Italian (it)", value: "it" }
            ]);
            presenter.setCreateLanguage("it");
            await settle();

            expect(presenter.vm.create?.createdText).toBe("Italian copy created.");
        });

        it("updates the alert after the first read: the error first, else the language error", async () => {
            const { presenter } = await openCreate({
                preview: vi.fn(async () => Result.ok({ ...PREVIEW, languageTaken: true }))
            });
            const alerts: Array<string | null | undefined> = [];
            const stop = autorun(() => {
                alerts.push(presenter.vm.create?.alert);
            });

            presenter.setCreateLanguage("it");
            await settle();
            stop();

            expect(alerts[0]).toBeNull();
            expect(alerts[alerts.length - 1]).toBe("Italian already has a copy.");
        });

        it("has no languages without the languages use case", async () => {
            const { presenter } = await openCreate({ languages: null });

            expect(presenter.vm.create?.languageOptions).toEqual([]);
            expect(presenter.vm.create?.noLanguages).toBe(true);
            expect(presenter.vm.create?.canSubmit).toBe(false);
        });

        it("defaults to Publish when translated with canPublish, else Draft", async () => {
            const withPublish = await openCreate();
            expect(withPublish.presenter.vm.create?.syncMode).toBe("publishWhenTranslated");
            expect(withPublish.presenter.vm.create?.syncModeNote).toBeNull();

            const withoutPublish = await openCreate({ canPublish: false });
            const create = withoutPublish.presenter.vm.create;
            expect(create?.syncMode).toBe("draft");
            expect(create?.syncModeNote).toBe(
                "You can't publish menus, so publishing modes are off."
            );
            expect(
                create?.syncModeOptions
                    .filter(option => option.disabled)
                    .map(option => option.value)
            ).toEqual(["publish", "publishWhenTranslated"]);
            withoutPublish.presenter.setCreateSyncMode("publish");
            expect(withoutPublish.presenter.vm.create?.syncMode).toBe("draft");
        });

        it("runs one preview per pick and drops an older answer", async () => {
            const older = deferred<Result<MenuCopyPreview, DomainError>>();
            const newer = deferred<Result<MenuCopyPreview, DomainError>>();
            const preview = vi.fn((_menuId: string, language: string) => {
                if (language === "it") {
                    return older.promise;
                }
                return newer.promise;
            });
            const { presenter } = await openCreate({
                languages: [...LANGUAGES, { id: "es", code: "es", name: "Spanish" }],
                preview
            });

            presenter.setCreateLanguage("it");
            expect(presenter.vm.create?.preflightLoading).toBe(true);
            presenter.setCreateLanguage("es");
            newer.resolve(Result.ok({ ...PREVIEW, missingTranslation: 0 }));
            await settle();
            older.resolve(Result.ok(PREVIEW));
            await settle();

            expect(preview).toHaveBeenCalledTimes(2);
            expect(preview).toHaveBeenNthCalledWith(1, "menu-1", "it");
            expect(preview).toHaveBeenNthCalledWith(2, "menu-1", "es");
            expect(presenter.vm.create?.preflightLoading).toBe(false);
            expect(presenter.vm.create?.preflight).toBe("31 of 40 nodes have a target in Spanish.");
        });

        it("names the nodes missing a translation", async () => {
            const { presenter } = await openCreate();

            presenter.setCreateLanguage("it");
            await settle();

            expect(presenter.vm.create?.preflight).toBe(
                "31 of 40 nodes have a target in Italian. 9 will be marked as missing a translation."
            );
            expect(presenter.vm.create?.canSubmit).toBe(true);
        });

        it("shows a taken language", async () => {
            const { presenter } = await openCreate({
                preview: vi.fn(async () => Result.ok({ ...PREVIEW, languageTaken: true }))
            });

            presenter.setCreateLanguage("it");
            await settle();

            expect(presenter.vm.create?.languageError).toBe("Italian already has a copy.");
            expect(presenter.vm.create?.preflight).toBeNull();
            expect(presenter.vm.create?.canSubmit).toBe(false);
        });

        it("creates, closes, re-reads once, calls copiesChanged and returns the new id", async () => {
            const { presenter, create, copies, listener } = await openCreate();
            presenter.setCreateLanguage("it");
            presenter.setCreateSyncMode("manual");
            await settle();

            const id = await presenter.createCopy();

            expect(id).toBe("copy-it");
            expect(create).toHaveBeenCalledTimes(1);
            expect(create).toHaveBeenCalledWith({
                menuId: "menu-1",
                language: "it",
                syncMode: "manual"
            });
            expect(presenter.vm.create).toBeNull();
            expect(copies).toHaveBeenCalledTimes(2);
            expect(listener.copiesRead).toHaveBeenCalledTimes(2);
            expect(listener.copiesChanged).toHaveBeenCalledTimes(1);
            expect(listener.copiesChanged).toHaveBeenCalledWith(DATA);
        });

        it("shows the taken text when the create fails with LanguageTaken", async () => {
            const { presenter, listener } = await openCreate({
                create: vi.fn(async () =>
                    Result.fail(new NavigationMenuLanguageTakenError("it", "copy-it"))
                )
            });
            presenter.setCreateLanguage("it");
            await settle();

            const id = await presenter.createCopy();

            expect(id).toBeNull();
            expect(presenter.vm.create?.languageError).toBe("Italian already has a copy.");
            expect(presenter.vm.create?.creating).toBe(false);
            expect(listener.copiesChanged).not.toHaveBeenCalled();
        });

        it("shows the admin text when the create fails with Duplicating", async () => {
            const { presenter } = await openCreate({
                create: vi.fn(async () => Result.fail(new NavigationMenuDuplicatingError("menu-1")))
            });
            presenter.setCreateLanguage("it");
            await settle();

            await presenter.createCopy();

            expect(presenter.vm.create?.error).toBe("This menu is still being duplicated.");
        });

        it("shows another failure's message", async () => {
            const { presenter } = await openCreate({
                create: vi.fn(async () =>
                    Result.fail(new DomainError({ message: "Being duplicated." }))
                )
            });
            presenter.setCreateLanguage("it");
            await settle();

            await presenter.createCopy();

            expect(presenter.vm.create?.error).toBe("Being duplicated.");
            expect(presenter.vm.create?.alert).toBe("Being duplicated.");
        });

        it("is disabled with a reason without canCreate", async () => {
            const { presenter } = await openCreate({ canCreate: false });

            expect(presenter.vm.createDisabledReason).toBe("You are not allowed to create menus.");
            expect(presenter.vm.create).toBeNull();
        });

        it("shows a failed re-read after a create", async () => {
            const copies = vi
                .fn()
                .mockResolvedValueOnce(Result.ok(DATA))
                .mockResolvedValueOnce(Result.fail(new DomainError({ message: "Read failed." })));
            const { presenter } = await openCreate({ copies });
            presenter.setCreateLanguage("it");
            await settle();

            await presenter.createCopy();

            expect(presenter.vm.loadError).toBe("Read failed.");
            expect(presenter.vm.loading).toBe(false);
        });

        it("a finished create does not close a newer dialog", async () => {
            const write = deferred<Result<MenuWriteResult, DomainError>>();
            const { presenter } = await openCreate({ create: vi.fn(() => write.promise) });
            presenter.setCreateLanguage("it");
            await settle();

            const pending = presenter.createCopy();
            presenter.closeCreate();
            presenter.openCreate();
            write.resolve(Result.ok(writeResult("copy-it")));
            await pending;

            expect(presenter.vm.create).not.toBeNull();
            expect(presenter.vm.create?.language).toBeNull();
        });

        it("shows a failed languages read and reads them again on the next create", async () => {
            const listLanguages = vi.fn(async (): Promise<Result<LanguageDto[], DomainError>> =>
                Result.fail(new DomainError({ message: "Down" }))
            );
            const { presenter } = await openCreate({ listLanguages });
            await settle();

            // The drawer's read failed, so opening the dialog read once more.
            expect(listLanguages).toHaveBeenCalledTimes(2);
            expect(presenter.vm.create?.languagesError).toBe("Couldn't load the languages.");
            expect(presenter.vm.create?.noLanguages).toBe(false);
            expect(presenter.vm.create?.canSubmit).toBe(false);

            listLanguages.mockResolvedValueOnce(Result.ok(LANGUAGES));
            presenter.closeCreate();
            presenter.openCreate();
            await settle();

            expect(listLanguages).toHaveBeenCalledTimes(3);
            expect(presenter.vm.create?.languagesError).toBeNull();
            expect(presenter.vm.create?.languageOptions).toEqual([
                { code: "it", label: "Italian" }
            ]);
        });

        it("does not report no languages while the languages still load", async () => {
            const languages = deferred<Result<LanguageDto[], DomainError>>();
            const { presenter } = await openCreate({
                listLanguages: vi.fn(() => languages.promise)
            });

            expect(presenter.vm.create?.noLanguages).toBe(false);
            expect(presenter.vm.create?.languagesLoading).toBe(true);
            expect(presenter.vm.create?.canSubmit).toBe(false);

            languages.resolve(Result.ok(LANGUAGES));
            await settle();

            expect(presenter.vm.create?.languagesLoading).toBe(false);
            expect(presenter.vm.create?.languageOptions).toEqual([
                { code: "it", label: "Italian" }
            ]);
        });

        it("ignores a close while creating", async () => {
            const write = deferred<Result<MenuWriteResult, DomainError>>();
            const { presenter } = await openCreate({ create: vi.fn(() => write.promise) });
            presenter.setCreateLanguage("it");
            await settle();

            const pending = presenter.createCopy();
            presenter.closeCreate();

            expect(presenter.vm.create?.creating).toBe(true);
            write.resolve(Result.ok(writeResult("copy-it")));
            await pending;
        });

        it("closes the dialog with closeCreate", async () => {
            const { presenter } = await openCreate();
            expect(presenter.vm.createDisabledReason).toBeNull();

            presenter.closeCreate();

            expect(presenter.vm.create).toBeNull();
        });
    });

    describe("detach", () => {
        const detachIt = async (presenter: Abstraction.Interface, onDetached?: Mock) => {
            presenter.openDetach("copy-de", onDetached);
            presenter.detach.setIdentifier("main-de");
            await vi.waitFor(() => expect(presenter.detach.vm.canSubmit).toBe(true));
            await presenter.detach.submit();
            await settle();
        };

        it("offers Detach on every copy line, off without canEdit or on the host's dirty copy", async () => {
            const allowed = setup();
            allowed.presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            expect(lineOf(allowed.presenter, "copy-de").canDetach).toBe(true);
            expect(lineOf(allowed.presenter, "copy-de").detachDisabledReason).toBeNull();

            const noEdit = setup({ canEdit: false });
            noEdit.presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            expect(lineOf(noEdit.presenter, "copy-de").canDetach).toBe(false);
            expect(lineOf(noEdit.presenter, "copy-de").detachDisabledReason).toBe(
                "You are not allowed to edit menus."
            );

            const dirty = setup();
            dirty.presenter.open({
                menuId: "copy-de",
                listener: listenerFor({ dirty: ["copy-de"] })
            });
            await settle();
            expect(lineOf(dirty.presenter, "copy-de").detachDisabledReason).toBe(
                "Save or discard your changes first."
            );
            expect(lineOf(dirty.presenter, "copy-fr").detachDisabledReason).toBeNull();
            dirty.presenter.openDetach("copy-de");
            expect(dirty.presenter.detach.vm.open).toBe(false);
        });

        it("opens the dialog with the copy's title and language", async () => {
            const { presenter } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();

            presenter.openDetach("copy-de");

            expect(presenter.detach.vm.open).toBe(true);
            expect(presenter.detach.vm.title).toBe("Detach German copy?");
        });

        it("re-reads the copies once and tells the listener and the caller after a detach", async () => {
            const after = copiesData([copyItem({ menuId: "copy-fr", language: "fr" })]);
            const copies = vi
                .fn()
                .mockResolvedValueOnce(Result.ok(DATA))
                .mockResolvedValueOnce(Result.ok(after));
            const { presenter, detach } = setup({ copies });
            const listener = listenerFor();
            const onDetached = vi.fn();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            await detachIt(presenter, onDetached);

            expect(detach).toHaveBeenCalledWith("copy-de", "main-de");
            expect(copies).toHaveBeenCalledTimes(2);
            expect(presenter.vm.copies.map(copy => copy.menuId)).toEqual(["copy-fr"]);
            expect(onDetached).toHaveBeenCalledWith("Main", "German");
            expect(listener.copyDetached).toHaveBeenCalledTimes(1);
            expect(listener.copyDetached).toHaveBeenCalledWith("copy-de");
            expect(listener.copiesChanged).not.toHaveBeenCalled();
        });

        it("reads nothing and tells nobody on cancel", async () => {
            const { presenter, copies } = setup();
            const listener = listenerFor();
            presenter.open({ menuId: "menu-1", listener });
            await settle();

            presenter.openDetach("copy-de");
            presenter.detach.close();
            await settle();

            expect(copies).toHaveBeenCalledTimes(1);
            expect(listener.copyDetached).not.toHaveBeenCalled();
        });

        it("dispose closes the dialog", async () => {
            const { presenter } = setup();
            presenter.open({ menuId: "menu-1", listener: null });
            await settle();
            presenter.openDetach("copy-de");

            presenter.dispose();

            expect(presenter.detach.vm.open).toBe(false);
        });
    });

    it("dispose unsubscribes from the build messages", async () => {
        const { presenter, buildMessages, copies } = setup();
        const unsubscribe = vi.fn();
        const subscribe = buildMessages.subscribe.bind(buildMessages);
        vi.spyOn(buildMessages, "subscribe").mockImplementation(listener => {
            const remove = subscribe(listener);
            unsubscribe.mockImplementation(remove);
            return unsubscribe;
        });
        presenter.open({ menuId: "menu-1", listener: null });
        await settle();

        presenter.dispose();

        expect(unsubscribe).toHaveBeenCalledTimes(1);
        expect(presenter.vm.open).toBe(false);
        buildMessages.received("menu-1");
        await settle();
        expect(copies).toHaveBeenCalledTimes(1);
    });
});
