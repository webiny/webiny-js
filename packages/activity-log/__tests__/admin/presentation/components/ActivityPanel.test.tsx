// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { makeAutoObservable } from "mobx";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import type { CmsContentEntryRevision } from "@webiny/app-headless-cms/types.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import { ContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import { RevisionsListPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/abstractions.js";
import { EntrySidebarFeature } from "@webiny/app-headless-cms/presentation/contentEntries/sidebar/feature.js";
import { SidebarPanelContext } from "@webiny/app-headless-cms/presentation/contentEntries/sidebar/SidebarPanelContext.js";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { Container } from "@webiny/di";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { ListActivityRecordsFeature } from "~/admin/features/listActivityRecords/feature.js";
import { ListActivityRecordsGateway } from "~/admin/features/listActivityRecords/index.js";
import { ActivityPanel } from "~/admin/presentation/activityPanel/components/ActivityPanel.js";
import { ActivityPanelFeature } from "~/admin/presentation/activityPanel/feature.js";

/*
 * The panel in the entry editor's sidebar, against stand-ins for the CMS form and its revision list:
 * that the panel follows the entry the form shows, and reads nothing until the sidebar opens it.
 */

afterEach(() => {
    cleanup();
});

const MODEL = { modelId: "article", name: "Article", fields: [] } as unknown as CmsModel;

const READER = Identity.createAuthenticated({
    id: "u-reader",
    type: "admin",
    displayName: "Ada Reader",
    roles: [],
    teams: [{ id: "interns-id", slug: "interns", name: "Interns" }],
    permissions: [],
    profile: { external: false },
    currentTenant: { id: "root", name: "Root" },
    defaultTenant: { id: "root", name: "Root" }
} as Identity.Data);

const savedEntry = (savedOn: string): CmsContentEntry => {
    return {
        id: "entry-1#0002",
        entryId: "entry-1",
        modelId: "article",
        savedOn,
        revisionSavedOn: savedOn,
        revisionLastPublishedOn: null,
        meta: { title: "Hello", status: "draft", version: 2, locked: false },
        values: {}
    } as unknown as CmsContentEntry;
};

const revision = (id: string, status: string): CmsContentEntryRevision => {
    return { id, meta: { status, version: 1 } } as unknown as CmsContentEntryRevision;
};

/** The CMS form presenter, reduced to its `vm`, which is observable as the real one's is. */
class FakeFormPresenter implements ContentEntryFormPresenter.Interface {
    vm: ContentEntryFormPresenter.ViewModel;
    loadRevision = vi.fn();
    saveRevision = vi.fn();
    publishRevision = vi.fn();
    unpublishRevision = vi.fn();
    deleteEntry = vi.fn();
    setFolderId = vi.fn();
    newEntry = vi.fn();
    patchEntryMeta = vi.fn();
    reset = vi.fn();

    constructor(entry: CmsContentEntry | null, model: CmsModel) {
        this.vm = {
            loading: null,
            loadError: null,
            entry,
            canCreateNewRevision: false,
            model,
            form: null,
            status: "draft",
            canSave: true,
            canPublish: true,
            canUnpublish: false,
            canDelete: true,
            isNewEntry: entry === null,
            isDirty: false
        };

        makeAutoObservable(this, {
            loadRevision: false,
            saveRevision: false,
            publishRevision: false,
            unpublishRevision: false,
            deleteEntry: false,
            setFolderId: false,
            newEntry: false,
            patchEntryMeta: false,
            reset: false
        });
    }

    save(entry: CmsContentEntry): void {
        this.vm.entry = entry;
        this.vm.isNewEntry = false;
    }
}

const revisionsPresenter = (
    revisions: CmsContentEntryRevision[]
): RevisionsListPresenter.Interface => {
    return {
        vm: { loading: false, revisions, items: [], visible: false },
        init: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        createRevision: vi.fn(),
        publishRevision: vi.fn(),
        unpublishRevision: vi.fn(),
        updateRevisionNote: vi.fn(),
        deleteRevision: vi.fn(),
        dispose: vi.fn()
    };
};

const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecordDto => {
    return {
        id: "rec-1",
        targetType: "cms-entry",
        targetId: "entry-1",
        revision: "entry-1#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada Editor" },
        action: "entry.update",
        source: "admin",
        correlationId: "corr-1",
        changeset: [{ path: "title", label: "Title" }],
        truncated: false,
        ...overrides
    };
};

const PANEL = "activityLog";

const settle = async () => {
    await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
    });
};

const renderEditor = (options: {
    entry: CmsContentEntry | null;
    revisions?: CmsContentEntryRevision[];
    model?: CmsModel;
    records?: TimelineRecordDto[];
}) => {
    const form = new FakeFormPresenter(options.entry, options.model ?? MODEL);
    const records = options.records ?? [record()];
    const gateway = {
        execute: vi.fn(async (_params: ListActivityRecordsGateway.Params) => {
            return { records, cursor: null, hasMore: false };
        })
    };

    const container = new Container();
    FormModelFeature.register(container);
    container.registerInstance(IdentityContext, {
        getIdentity: () => READER,
        setIdentity: () => {},
        clear: () => {}
    });
    ListActivityRecordsFeature.register(container);
    container.registerInstance(ListActivityRecordsGateway, gateway);
    ActivityPanelFeature.register(container);
    container.registerInstance(ContentEntryFormPresenter, form);
    container.registerInstance(RevisionsListPresenter, revisionsPresenter(options.revisions ?? []));
    container.registerInstance(LocalStorage, {
        get: () => undefined,
        set: () => undefined
    } as unknown as LocalStorage.Interface);
    EntrySidebarFeature.register(container);
    const { presenter: sidebar } = EntrySidebarFeature.resolve(container);
    sidebar.define([{ name: PANEL, group: "top", defaultOpen: false }]);

    const rendered = render(
        <DiContainerProvider container={container}>
            <AdminUiProvider>
                <SidebarPanelContext.Provider value={{ name: PANEL, actionsSlot: null }}>
                    <ActivityPanel />
                </SidebarPanelContext.Provider>
            </AdminUiProvider>
        </DiContainerProvider>
    );

    return {
        ...rendered,
        form,
        gateway,
        /** Whether the sidebar shows the panel's button: false while the panel hides itself. */
        offered: () => !sidebar.vm.panels.find(panel => panel.name === PANEL)?.hidden,
        /** Why the panel's button is greyed out, or `null` while it can open. */
        disabled: () => sidebar.vm.panels.find(panel => panel.name === PANEL)?.disabled ?? null,
        open: () => act(() => sidebar.open(PANEL)),
        close: () => act(() => sidebar.close(PANEL)),
        panelOpen: () => ActivityPanelFeature.resolve(container).presenter.vm.open,
        text: () => rendered.container.textContent ?? ""
    };
};

describe("the activity panel in the entry editor", () => {
    it("greys out the panel on an unsaved entry, and does not open it", async () => {
        const { gateway, offered, disabled, open, text } = renderEditor({ entry: null });
        await settle();

        expect(offered()).toBe(true);
        expect(disabled()).toBe("Save the entry to see its activity");

        open();
        await settle();

        expect(text()).not.toContain("Activity");
        expect(gateway.execute).not.toHaveBeenCalled();
    });

    it("takes the panel off the rail on a model tagged $collaboration:false", async () => {
        const model = { ...MODEL, modelId: "wbyTenant", tags: ["$collaboration:false"] };
        const { gateway, offered } = renderEditor({
            entry: savedEntry("v1"),
            model: model as unknown as CmsModel
        });
        await settle();

        expect(offered()).toBe(false);
        expect(gateway.execute).not.toHaveBeenCalled();
    });

    it("enables the panel on a saved entry", async () => {
        const { disabled } = renderEditor({ entry: savedEntry("v1") });
        await settle();

        expect(disabled()).toBe(null);
    });

    it("reads nothing until it is opened", async () => {
        const { gateway, offered } = renderEditor({ entry: savedEntry("v1") });
        await settle();

        expect(offered()).toBe(true);
        expect(gateway.execute).not.toHaveBeenCalled();
    });

    it("opens from the sidebar and lists the entry's activity", async () => {
        const { gateway, open, text } = renderEditor({ entry: savedEntry("v1") });

        open();
        await settle();

        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(gateway.execute.mock.calls[0]![0]).toMatchObject({
            targetType: "cms-entry",
            targetId: "entry-1",
            modelId: "article"
        });
        expect(text()).toContain("Ada Editor");
        expect(text()).toContain("Revision 1");
    });

    it("closes when the sidebar closes it", async () => {
        const { open, close, panelOpen } = renderEditor({ entry: savedEntry("v1") });

        open();
        await settle();
        expect(panelOpen()).toBe(true);

        close();
        await settle();
        expect(panelOpen()).toBe(false);
    });

    it("labels revisions with the form's own revision list", async () => {
        const { open, text } = renderEditor({
            entry: savedEntry("v1"),
            revisions: [revision("entry-1#0001", "published")]
        });

        open();
        await settle();

        expect(text()).toContain("published");
    });

    it("refreshes when the form saves the entry", async () => {
        const { form, gateway, open } = renderEditor({ entry: savedEntry("v1") });

        open();
        await settle();

        act(() => form.save(savedEntry("v2")));
        await settle();

        expect(gateway.execute.mock.calls.length).toBeGreaterThan(1);
    });

    it("stops following the form when the editor closes", async () => {
        const { form, gateway, open, unmount } = renderEditor({ entry: savedEntry("v1") });

        open();
        await settle();
        unmount();

        form.save(savedEntry("v2"));
        await settle();

        expect(gateway.execute).toHaveBeenCalledTimes(1);
    });
    it("leaves out a field the form's model hides from the reader", async () => {
        // The model is the one the form shows, rules and layout as the model editor stores them.
        const model = {
            modelId: "article",
            name: "Article",
            fields: [
                { id: "title-id", fieldId: "title", label: "Title", type: "text" },
                { id: "budget-id", fieldId: "budget", label: "Budget", type: "number" }
            ],
            layout: [
                ["title-id"],
                [
                    {
                        id: "tabs-1",
                        type: "tabs",
                        label: "More",
                        tabs: [
                            {
                                id: "tab-1",
                                label: "Finance",
                                layout: [["budget-id"]],
                                rules: [
                                    {
                                        type: "accessControl",
                                        target: "identity",
                                        operator: "matches",
                                        value: "team:interns",
                                        action: "hide"
                                    }
                                ]
                            }
                        ]
                    }
                ]
            ]
        } as unknown as CmsModel;
        const changed = record({
            changeset: [
                { path: "title", label: "Title" },
                { path: "budget", label: "Budget" }
            ]
        });
        const { open, text } = renderEditor({ entry: savedEntry("v1"), model, records: [changed] });

        open();
        await settle();

        expect(text()).toContain("Title");
        expect(text()).not.toContain("Budget");
    });
});
