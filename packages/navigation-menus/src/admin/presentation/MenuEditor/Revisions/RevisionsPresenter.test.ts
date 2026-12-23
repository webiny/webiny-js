import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { reaction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/abstractions.js";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import { MenuDraft } from "~/admin/presentation/MenuEditor/MenuDraft.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import type { NotBuiltMembers } from "~/admin/presentation/MenuEditor/NotBuiltMembers.js";
import { RevisionsPresenter as Abstraction } from "./abstractions.js";
import type { RevisionRow } from "./abstractions.js";
import { RevisionsPresenter } from "./RevisionsPresenter.js";

interface IFakeHost extends EditorHost {
    vm: MenuEditorVm;
}

const SAVED_ON = "2026-12-04T10:00:00.000Z";

const item = (version: number, status: string): MenuRevisionItem => ({
    id: `main#000${version}`,
    version,
    status,
    savedOn: SAVED_ON,
    savedBy: { id: "u1", displayName: "Ana Horvat", type: "admin" },
    bySync: false
});

/** Revision 3 is the latest draft, 2 the published one, 1 unpublished. */
const ITEMS: MenuRevisionItem[] = [item(3, "draft"), item(2, "published"), item(1, "unpublished")];

const createHostVm = (overrides: Partial<MenuEditorVm> = {}): MenuEditorVm =>
    ({
        menuId: "main",
        latestRevisionId: "main#0003",
        publishedRevisionId: "main#0002",
        viewingRevision: null,
        dirty: false,
        saving: false,
        building: false,
        duplicating: false,
        publishDisabledReason: null,
        canPublish: true,
        canUnpublish: true,
        canDelete: true,
        ...overrides
    }) as unknown as MenuEditorVm;

describe("RevisionsPresenter", () => {
    let presenter: Abstraction.Interface;
    let listMenuRevisions: Mock;
    let host: IFakeHost;

    const setup = async (
        overrides: Partial<MenuEditorVm> = {},
        items: MenuRevisionItem[] = ITEMS
    ): Promise<void> => {
        const container = new Container();
        listMenuRevisions = vi.fn(async () => Result.ok(items));
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: listMenuRevisions
        } as unknown as ListMenuRevisionsUseCase.Interface);
        container.register(RevisionsPresenter);
        presenter = container.resolve(Abstraction);
        host = {
            vm: createHostVm(overrides),
            notifier: null,
            updateNode: vi.fn(),
            changeNodeType: vi.fn(() => null),
            isNodeDataUnchanged: vi.fn(() => true),
            nodeBuildIssues: vi.fn(() => []),
            // The revisions presenter reads neither.
            generated: {} as unknown as GeneratedRowsPresenter.Interface,
            listPreview: {} as unknown as ListPreviewPresenter.Interface,
            menuSettings: {} as unknown as MenuSettingsPresenter.Interface,
            copyEditor: {} as unknown as CopyEditorPresenter.Interface,
            // The revisions presenter does not read the menu draft.
            draft: new MenuDraft(),
            menuIssues: { title: null, settings: {} },
            saveWarnings: [],
            unfinishedKeys: [],
            setTitle: vi.fn(),
            setMenuSetting: vi.fn(),
            removeMenuSetting: vi.fn(),
            overrideChanged: vi.fn(),
            languageLabel: vi.fn(() => "Any language"),
            nodeLabel: vi.fn(() => ""),
            identifierChanged: vi.fn(),
            identifierLocked: vi.fn(),
            openDuplicate: vi.fn(),
            notBuiltMembers: { member: vi.fn(() => null) } as unknown as NotBuiltMembers
        };
        presenter.attach(host);
        await presenter.show();
    };

    const row = (version: number): RevisionRow => {
        const found = presenter.vm.rows.find(item => item.version === version);
        if (!found) {
            throw new Error(`No row for revision ${version}.`);
        }
        return found;
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("lists the revisions with their status texts", async () => {
        await setup();

        expect(listMenuRevisions).toHaveBeenCalledWith("main");
        expect(presenter.vm.open).toBe(true);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.rows).toEqual([
            {
                id: "main#0003",
                version: 3,
                status: "draft",
                savedBy: "Ana Horvat",
                bySync: false,
                syncedFrom: null,
                savedOn: SAVED_ON,
                isLatest: true,
                statusTag: { text: "Draft", variant: "neutral-muted" },
                isCurrent: true,
                publishAction: null,
                publishDisabledReason: null,
                unpublishVisible: false,
                unpublishDisabledReason: null,
                deleteDisabledReason: "You're editing this revision."
            },
            {
                id: "main#0002",
                version: 2,
                status: "published",
                savedBy: "Ana Horvat",
                bySync: false,
                syncedFrom: null,
                savedOn: SAVED_ON,
                isLatest: false,
                statusTag: { text: "Live", variant: "success-light" },
                isCurrent: false,
                publishAction: null,
                publishDisabledReason: null,
                unpublishVisible: true,
                unpublishDisabledReason: null,
                deleteDisabledReason: "The live revision can't be deleted."
            },
            {
                id: "main#0001",
                version: 1,
                status: "unpublished",
                savedBy: "Ana Horvat",
                bySync: false,
                syncedFrom: null,
                savedOn: SAVED_ON,
                isLatest: false,
                statusTag: { text: "Unpublished", variant: "neutral-light" },
                isCurrent: false,
                publishAction: "rollback",
                publishDisabledReason: null,
                unpublishVisible: false,
                unpublishDisabledReason: null,
                deleteDisabledReason: null
            }
        ]);
    });

    it("flags a revision written by sync", async () => {
        await setup({}, [{ ...item(3, "draft"), bySync: true }, item(2, "published")]);

        expect(row(3).bySync).toBe(true);
        expect(row(2).bySync).toBe(false);
    });

    it("words a sync-written revision as synced from the source language", async () => {
        await setup({ sourceLanguageLabel: "English" }, [
            { ...item(3, "draft"), bySync: true },
            item(2, "published")
        ]);

        expect(row(3).syncedFrom).toBe("Synced from English");
        expect(row(2).syncedFrom).toBeNull();
    });

    it("shows a missing savedBy as null", async () => {
        await setup({}, [{ ...item(3, "draft"), savedBy: null }, item(2, "published")]);

        expect(row(3).savedBy).toBeNull();
    });

    it("marks the viewed revision in a revision view", async () => {
        await setup({ viewingRevision: { id: "main#0001", version: 1, status: "unpublished" } });

        expect(row(1).isCurrent).toBe(true);
        expect(row(3).isCurrent).toBe(false);
    });

    it("offers rollback on an older revision that was live, and nothing on the published and the current one", async () => {
        await setup();

        expect(presenter.vm.rows.map(item => item.publishAction)).toEqual([null, null, "rollback"]);
        expect(presenter.vm.rows.map(item => item.unpublishVisible)).toEqual([false, true, false]);
    });

    it("offers publish on the latest revision while another one is open", async () => {
        await setup({ viewingRevision: { id: "main#0001", version: 1, status: "unpublished" } });

        expect(presenter.vm.rows.map(item => item.publishAction)).toEqual(["publish", null, null]);
    });

    it("offers nothing on an older revision that was never live", async () => {
        await setup({}, [item(3, "draft"), item(2, "draft"), item(1, "published")]);

        expect(row(2).publishAction).toBeNull();
    });

    it("tags the published revision Live, an earlier live one Unpublished and the rest Draft", async () => {
        await setup();

        expect(row(2).statusTag).toEqual({ text: "Live", variant: "success-light" });
        expect(row(1).statusTag).toEqual({ text: "Unpublished", variant: "neutral-light" });
        expect(row(3).statusTag).toEqual({ text: "Draft", variant: "neutral-muted" });
    });

    it("marks the current revision apart from its status tag", async () => {
        await setup({ viewingRevision: { id: "main#0001", version: 1, status: "unpublished" } });

        expect(row(1).isCurrent).toBe(true);
        expect(row(1).statusTag.text).toBe("Unpublished");
        expect(row(1).publishAction).toBeNull();
    });

    describe("publish disabled reasons", () => {
        it("frees the latest revision while another one is open", async () => {
            await setup({
                viewingRevision: { id: "main#0001", version: 1, status: "unpublished" },
                publishDisabledReason: "Open the latest revision to publish."
            });

            expect(row(3).publishAction).toBe("publish");
            expect(row(3).publishDisabledReason).toBeNull();
        });

        it("is disabled on the latest revision while building in a revision view", async () => {
            await setup({
                viewingRevision: { id: "main#0001", version: 1, status: "unpublished" },
                building: true
            });

            expect(row(3).publishDisabledReason).toBe(
                "A build is running. Publish when it finishes."
            );
        });

        it("keeps the latest revision's publish to the editor header when it is open", async () => {
            await setup({
                publishDisabledReason: "Nothing to publish: the latest revision is live."
            });

            expect(row(3).publishAction).toBeNull();
            expect(row(1).publishDisabledReason).toBeNull();
        });

        it("explains a missing permission on an older revision", async () => {
            await setup({ canPublish: false });

            expect(row(1).publishDisabledReason).toBe("You are not allowed to publish menus.");
        });

        it("is disabled on an older revision while building", async () => {
            await setup({ building: true });

            expect(row(1).publishDisabledReason).toBe(
                "A build is running. Publish when it finishes."
            );
        });

        it("is disabled on an older revision while saving", async () => {
            await setup({ saving: true });

            expect(row(1).publishDisabledReason).toBe("Wait for the save to finish.");
        });
    });

    it("disables rollback and unpublish while the group is duplicating", async () => {
        await setup({ duplicating: true });

        const reason = "This menu is being duplicated. You can edit it when duplication finishes.";
        expect(row(1).publishDisabledReason).toBe(reason);
        expect(row(2).unpublishDisabledReason).toBe(reason);
    });

    it("disables unpublish while saving", async () => {
        await setup({ saving: true });

        expect(row(2).unpublishDisabledReason).toBe("Wait for the save to finish.");
    });

    it("explains a missing unpublish permission", async () => {
        await setup({ canUnpublish: false });

        expect(row(2).unpublishDisabledReason).toBe("You are not allowed to unpublish menus.");
    });

    describe("delete disabled reasons", () => {
        it("refuses the current revision", async () => {
            await setup();

            expect(row(3).deleteDisabledReason).toBe("You're editing this revision.");
            expect(row(1).deleteDisabledReason).toBeNull();
        });

        it("refuses the viewed revision in a revision view and frees the latest", async () => {
            await setup({
                viewingRevision: { id: "main#0001", version: 1, status: "unpublished" }
            });

            expect(row(1).deleteDisabledReason).toBe("You're editing this revision.");
            expect(row(3).deleteDisabledReason).toBeNull();
        });

        it("refuses the live revision first when it is also the current one", async () => {
            await setup({ latestRevisionId: "main#0002" }, [item(2, "published")]);

            expect(row(2).deleteDisabledReason).toBe("The live revision can't be deleted.");
        });

        it("refuses every revision without the delete permission", async () => {
            await setup({ canDelete: false });

            expect(presenter.vm.rows.map(item => item.deleteDisabledReason)).toEqual([
                "You are not allowed to delete menu revisions.",
                "You are not allowed to delete menu revisions.",
                "You are not allowed to delete menu revisions."
            ]);
        });
    });

    describe("reload", () => {
        it("makes no call when closed", async () => {
            await setup();
            presenter.hide();
            listMenuRevisions.mockClear();

            await presenter.reload();

            expect(listMenuRevisions).not.toHaveBeenCalled();
        });

        it("reads the revisions again when open", async () => {
            await setup();
            listMenuRevisions.mockResolvedValueOnce(Result.ok([item(4, "draft"), ...ITEMS]));

            const reload = presenter.reload();
            // The rows stay on screen meanwhile.
            expect(presenter.vm.loading).toBe(false);
            await reload;

            expect(presenter.vm.rows.map(item => item.version)).toEqual([4, 3, 2, 1]);
        });

        it("shows a read error and does not reject", async () => {
            await setup();
            listMenuRevisions.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );

            await presenter.reload();

            expect(presenter.vm.error).toBe("Network down.");
            expect(presenter.vm.loading).toBe(false);
        });
    });

    it("sets and clears the error", async () => {
        await setup();

        presenter.setError("Could not delete.");
        expect(presenter.vm.error).toBe("Could not delete.");

        presenter.setError(null);
        expect(presenter.vm.error).toBeNull();
    });

    it("reset closes the drawer and clears the rows", async () => {
        await setup();
        presenter.setError("Could not delete.");

        presenter.reset();

        expect(presenter.vm).toEqual({
            open: false,
            loading: false,
            rows: [],
            error: null,
            deleteConfirm: null
        });
    });

    describe("delete confirm", () => {
        it("opens for the asked row and closes, observed after the first read", async () => {
            await setup();
            const seen: Array<string | null> = [];
            const stop = reaction(
                () => presenter.vm.deleteConfirm?.title ?? null,
                title => seen.push(title)
            );

            presenter.askDelete(row(1));
            expect(presenter.vm.deleteConfirm).toEqual({
                revisionId: "main#0001",
                title: "Delete revision 1?"
            });
            presenter.closeDeleteConfirm();
            stop();

            expect(seen).toEqual(["Delete revision 1?", null]);
            expect(presenter.vm.deleteConfirm).toBeNull();
        });

        it("stays open while the rows reload", async () => {
            await setup();
            presenter.askDelete(row(1));
            listMenuRevisions.mockResolvedValueOnce(Result.ok([item(3, "draft")]));

            await presenter.reload();

            expect(presenter.vm.deleteConfirm?.title).toBe("Delete revision 1?");
        });

        it("closes on reset", async () => {
            await setup();
            presenter.askDelete(row(1));

            presenter.reset();

            expect(presenter.vm.deleteConfirm).toBeNull();
        });
    });
});
