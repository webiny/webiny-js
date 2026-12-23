import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { NavigationMenuDuplicatingError } from "~/admin/domain/errors.js";
import { NavigationMenuSlugLockedError } from "~/admin/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/admin/domain/errors.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { ChangeMenuSlugUseCase } from "~/admin/features/ChangeMenuSlug/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import type { MenuSettingsPresenter as SettingsAbstraction } from "./MenuSettings/abstractions.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface ISetupOptions {
    copy?: boolean;
    slugLocked?: boolean;
    canEdit?: boolean;
    canCreate?: boolean;
    /** Opens this older revision instead of the latest. */
    revision?: string;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    info: Mock;
    errorWithAction: Mock;
    infoWithAction: Mock;
    copyText: Mock;
}

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    }
];

const BUILT: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {},
    targetTitles: {}
};

const createToken = (overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: "main#0002",
    publishedRevisionId: null,
    ...overrides
});

const createMenu = (title: string, id = "main#0002"): MenuRevisionData => ({
    id,
    menuId: "main",
    version: id === "main#0002" ? 2 : 1,
    status: "draft",
    locked: false,
    title,
    language: "en-US",
    tree: [{ id: "a", type: "group", title: "A", data: {}, extensions: {}, children: [] }],
    settings: {},
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const createGroup = (slug: string, slugLocked: boolean): MenuGroupData => ({
    groupId: "group-main",
    rootMenuId: "main",
    slug,
    duplicating: false,
    slugLocked
});

const createDetails = (options: ISetupOptions, slug: string): MenuDetails => {
    const copy = options.copy ?? false;
    return {
        menu: createMenu("Main menu", options.revision ?? "main#0002"),
        group: createGroup(slug, options.slugLocked ?? false),
        record: {
            menuId: "main",
            groupId: "group-main",
            source: copy ? "root" : null,
            syncMode: copy ? "draft" : null
        },
        publishedRevisionId: null,
        token: createToken()
    };
};

const saveResult = (): MenuWriteResult => ({
    menu: createMenu("Header", "main#0002"),
    token: createToken({ savedOn: "2026-12-04T11:00:00.000Z" }),
    warnings: [],
    syncModeChanged: null
});

describe("MenuEditorPresenter identifier", () => {
    let editor: Abstraction.Interface;
    let presenter: SettingsAbstraction.Interface;
    let checkMenuSlug: Mock;
    let changeMenuSlug: Mock;
    let updateMenu: Mock;
    let notifier: INotifierMocks;
    let slug: string;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        slug = "main";

        container.registerInstance(GetMenuUseCase, {
            execute: vi.fn(async () => Result.ok(createDetails(options, slug)))
        } as unknown as GetMenuUseCase.Interface);
        container.registerInstance(ListNodeTypesUseCase, {
            execute: vi.fn(async () => Result.ok(NODE_TYPES))
        } as unknown as ListNodeTypesUseCase.Interface);
        container.registerInstance(ListNodeFieldsUseCase, {
            execute: vi.fn(async () => Result.ok({ fields: [], layout: [] }))
        } as unknown as ListNodeFieldsUseCase.Interface);
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: vi.fn(async () => Result.ok({ rootMenuId: "main", root: null, copies: [] }))
        } as unknown as GetMenuCopiesUseCase.Interface);
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: vi.fn(async () => Result.ok(BUILT))
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () =>
                Result.ok([{ id: "1", code: "en-US", name: "English (US)" }])
            )
        } as unknown as ListLanguagesUseCase.Interface);
        container.registerInstance(LoadMenuSettingsUseCase, {
            execute: vi.fn(async () => Result.ok({ levels: [], fields: [] }))
        } as unknown as LoadMenuSettingsUseCase.Interface);
        updateMenu = vi.fn(async () => Result.ok(saveResult()));
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        container.registerInstance(UnpublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as UnpublishMenuUseCase.Interface);
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => options.canEdit ?? true),
            canCreate: vi.fn(() => options.canCreate ?? true),
            canPublish: vi.fn(() => true),
            canUnpublish: vi.fn(() => true),
            canDelete: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);
        container.registerInstance(LocalStorage, {
            get: vi.fn(() => undefined),
            set: vi.fn(),
            remove: vi.fn(),
            clear: vi.fn(),
            keys: vi.fn(() => [])
        } as unknown as LocalStorage.Interface);
        container.registerInstance(RebuildMenuUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as RebuildMenuUseCase.Interface);
        container.registerInstance(StopMenuBuildUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as StopMenuBuildUseCase.Interface);
        container.registerInstance(PreviewListNodesUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as PreviewListNodesUseCase.Interface);

        checkMenuSlug = vi.fn(async () => Result.ok({ available: true, takenByTitle: null }));
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: checkMenuSlug
        } as unknown as CheckMenuSlugUseCase.Interface);
        changeMenuSlug = vi.fn(async (_groupId: string, next: string) =>
            Result.ok(createGroup(next, false))
        );
        container.registerInstance(ChangeMenuSlugUseCase, {
            execute: changeMenuSlug
        } as unknown as ChangeMenuSlugUseCase.Interface);
        container.registerInstance(DuplicateMenuGroupUseCase, {
            execute: vi.fn()
        } as unknown as DuplicateMenuGroupUseCase.Interface);

        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
        container.register(NodeFormPresenter);
        container.register(ListPreviewPresenter);
        container.register(MenuSettingsPresenter);
        registerLanguageCopiesFakes(container);
        registerCopyEditorFakes(container);
        container.register(LanguageCopiesPresenter);
        container.register(DuplicateMenuPresenter);
        PendingRevisionIssuesFeature.register(container);
        container.register(MenuEditorPresenter);
        editor = container.resolve(Abstraction);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            info: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        };
        editor.setNotifier(notifier);
        presenter = editor.menuSettings;
        await editor.load({ menuId: "main", revision: options.revision ?? null });
    };

    /** Types a new identifier and waits for the check's answer. */
    const typeAvailable = async (value: string): Promise<void> => {
        presenter.setIdentifier(value);
        await vi.waitFor(() => expect(presenter.vm.identifier.canChange).toBe(true));
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("is editable on the original until the first build", async () => {
        await setup();

        const identifier = presenter.vm.identifier;
        expect(editor.vm.groupId).toBe("group-main");
        expect(editor.vm.slugLocked).toBe(false);
        expect(identifier.mode).toBe("editable");
        expect(identifier.value).toBe("main");
        expect(identifier.state).toEqual({ kind: "current" });
        expect(identifier.readOnly).toBe(false);
        expect(identifier.canChange).toBe(false);
        expect(identifier.changing).toBe(false);
        expect(identifier.error).toBeNull();
        expect(checkMenuSlug).not.toHaveBeenCalled();
    });

    it("is locked once the menu was built", async () => {
        await setup({ slugLocked: true });

        const identifier = presenter.vm.identifier;
        expect(editor.vm.slugLocked).toBe(true);
        expect(identifier.mode).toBe("locked");
        expect(identifier.value).toBe("main");
        expect(identifier.readOnly).toBe(true);
        expect(identifier.canChange).toBe(false);
        expect(identifier.duplicateDisabledReason).toBeNull();
    });

    it("is read-only on a copy", async () => {
        await setup({ copy: true });

        expect(presenter.vm.identifier.mode).toBe("copy");
        expect(presenter.vm.identifier.readOnly).toBe(true);
        expect(presenter.vm.identifier.canChange).toBe(false);
    });

    it("checks with the loaded group id and enables the change only when available", async () => {
        await setup();

        presenter.setIdentifier("header");
        expect(presenter.vm.identifier.state).toEqual({ kind: "checking" });
        expect(presenter.vm.identifier.canChange).toBe(false);
        await vi.waitFor(() =>
            expect(presenter.vm.identifier.state).toEqual({ kind: "available" })
        );

        expect(checkMenuSlug).toHaveBeenCalledWith("header", "group-main");
        expect(presenter.vm.identifier.canChange).toBe(true);

        presenter.setIdentifier("main");
        expect(presenter.vm.identifier.state).toEqual({ kind: "current" });
        expect(presenter.vm.identifier.canChange).toBe(false);
    });

    it("a change keeps the dirty draft and the token; a later save sends the same token", async () => {
        await setup();
        editor.setTitle("Header");
        expect(editor.vm.dirty).toBe(true);
        await typeAvailable("header");

        await presenter.changeIdentifier();

        expect(changeMenuSlug).toHaveBeenCalledWith("group-main", "header");
        expect(editor.vm.identifier).toBe("header");
        expect(presenter.vm.identifier.value).toBe("header");
        expect(presenter.vm.identifier.state).toEqual({ kind: "current" });
        expect(presenter.vm.identifier.changing).toBe(false);
        expect(editor.vm.dirty).toBe(true);
        expect(editor.draft.title).toBe("Header");
        expect(notifier.success).toHaveBeenCalledWith(
            "Identifier changed. The website loads this menu as header."
        );

        const saved = await editor.save();

        expect(saved).toBe(true);
        const input: UpdateMenuInput = updateMenu.mock.calls[0][0];
        expect(input.token).toEqual(createToken());
        expect(input.title).toBe("Header");
        expect(editor.vm.dirty).toBe(false);
        expect(editor.vm.identifier).toBe("header");
    });

    it("switches to locked when the API answers SlugLocked", async () => {
        await setup();
        await typeAvailable("header");
        changeMenuSlug.mockResolvedValueOnce(
            Result.fail(new NavigationMenuSlugLockedError("group-main"))
        );

        await presenter.changeIdentifier();

        expect(editor.vm.slugLocked).toBe(true);
        expect(presenter.vm.identifier.mode).toBe("locked");
        expect(presenter.vm.identifier.value).toBe("main");
        expect(presenter.vm.identifier.error).toBeNull();
        expect(notifier.success).not.toHaveBeenCalled();
    });

    it("checks again when the API answers SlugTaken", async () => {
        await setup();
        await typeAvailable("header");
        changeMenuSlug.mockResolvedValueOnce(
            Result.fail(new NavigationMenuSlugTakenError("header"))
        );
        checkMenuSlug.mockResolvedValueOnce(Result.ok({ available: false, takenByTitle: "Top" }));

        await presenter.changeIdentifier();

        await vi.waitFor(() =>
            expect(presenter.vm.identifier.state).toEqual({ kind: "taken", takenByTitle: "Top" })
        );
        expect(checkMenuSlug).toHaveBeenCalledTimes(2);
        expect(presenter.vm.identifier.canChange).toBe(false);
        expect(presenter.vm.identifier.error).toBeNull();
        expect(editor.vm.identifier).toBe("main");
    });

    it("shows the Duplicating message", async () => {
        await setup();
        await typeAvailable("header");
        changeMenuSlug.mockResolvedValueOnce(
            Result.fail(new NavigationMenuDuplicatingError("group-main"))
        );

        await presenter.changeIdentifier();

        expect(presenter.vm.identifier.error).toBe("This menu is still being duplicated.");
        expect(presenter.vm.identifier.mode).toBe("editable");
        expect(editor.vm.identifier).toBe("main");
    });

    it("shows another failure's message", async () => {
        await setup();
        await typeAvailable("header");
        changeMenuSlug.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Something broke." }))
        );

        await presenter.changeIdentifier();

        expect(presenter.vm.identifier.error).toBe("Something broke.");
    });

    it("updates the field's note and alert after the first read", async () => {
        await setup();
        const notes: Array<string | undefined> = [];
        const alerts: Array<string | null> = [];
        const stop = autorun(() => {
            notes.push(presenter.vm.identifier.feedback.note);
            alerts.push(presenter.vm.identifier.alert);
        });
        await typeAvailable("header");
        changeMenuSlug.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Something broke." }))
        );

        await presenter.changeIdentifier();
        stop();

        expect(notes[0]).toBeUndefined();
        expect(notes).toContain("Checking…");
        expect(notes).toContain("Available");
        expect(alerts[0]).toBeNull();
        expect(alerts[alerts.length - 1]).toBe("Something broke.");
    });

    it("a read-only editor refuses setIdentifier and changeIdentifier", async () => {
        await setup({ revision: "main#0001" });

        expect(presenter.vm.identifier.readOnly).toBe(true);
        presenter.setIdentifier("header");
        await presenter.changeIdentifier();

        expect(presenter.vm.identifier.value).toBe("main");
        expect(checkMenuSlug).not.toHaveBeenCalled();
        expect(changeMenuSlug).not.toHaveBeenCalled();
    });

    it("refuses an identifier change without canEdit", async () => {
        await setup({ canEdit: false });

        presenter.setIdentifier("header");
        await presenter.changeIdentifier();

        expect(presenter.vm.identifier.readOnly).toBe(true);
        expect(presenter.vm.identifier.value).toBe("main");
        expect(changeMenuSlug).not.toHaveBeenCalled();
    });

    it("resets the identifier after a load", async () => {
        await setup();
        presenter.setIdentifier("header");
        slug = "main-nav";

        await editor.load({ menuId: "main", revision: null });

        expect(presenter.vm.identifier.value).toBe("main-nav");
        expect(presenter.vm.identifier.state).toEqual({ kind: "current" });
    });

    it("the locked link opens the duplicate dialog with the menu id and title", async () => {
        await setup({ slugLocked: true });
        const open = vi.spyOn(editor.duplicate, "open");

        presenter.openDuplicate();

        expect(open).toHaveBeenCalledWith({ menuId: "main", title: "Main menu" });
        expect(editor.duplicate.vm.open).toBe(true);
        expect(editor.duplicate.vm.title).toBe("Main menu (copy)");
    });

    it("the locked link is disabled while the editor is dirty", async () => {
        await setup({ slugLocked: true });
        const open = vi.spyOn(editor.duplicate, "open");
        editor.setTitle("Header");

        expect(presenter.vm.identifier.duplicateDisabledReason).toBe(
            "Save or discard your changes first."
        );
        presenter.openDuplicate();

        expect(open).not.toHaveBeenCalled();
    });

    it("the locked link is disabled without canCreate", async () => {
        await setup({ slugLocked: true, canCreate: false });
        const open = vi.spyOn(editor.duplicate, "open");

        expect(presenter.vm.identifier.duplicateDisabledReason).toBe(
            "You are not allowed to create menus."
        );
        presenter.openDuplicate();

        expect(open).not.toHaveBeenCalled();
    });

    it("the locked link is disabled in a revision view", async () => {
        await setup({ slugLocked: true, revision: "main#0001" });
        const open = vi.spyOn(editor.duplicate, "open");

        expect(presenter.vm.identifier.duplicateDisabledReason).toBe(
            "Open the latest revision to use this."
        );
        presenter.openDuplicate();
        editor.openDuplicate();

        expect(open).not.toHaveBeenCalled();
        expect(editor.duplicate.vm.open).toBe(false);
    });

    it("the editor's dispose disposes the duplicate presenter", async () => {
        await setup();
        const dispose = vi.spyOn(editor.duplicate, "dispose");

        editor.dispose();

        expect(dispose).toHaveBeenCalledTimes(1);
    });
});
