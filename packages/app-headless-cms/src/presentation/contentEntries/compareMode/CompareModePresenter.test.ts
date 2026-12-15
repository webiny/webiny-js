import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { when } from "mobx";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { LayoutTreePresenter } from "@webiny/app-admin/features/formModel/layoutTree/abstractions.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { GetRevisionUseCase } from "~/features/contentEntry/getRevision/abstractions.js";
import { ContentEntryFormFactory } from "~/presentation/contentEntries/form/abstractions.js";
import { ContentEntryFormPresenter } from "~/presentation/contentEntries/form/abstractions.js";
import { RevisionsListPresenter } from "~/presentation/contentEntries/revisionsList/abstractions.js";
import { CompareModePresenter as Abstraction } from "./abstractions.js";
import { CompareModePresenter } from "./CompareModePresenter.js";

type Status = "draft" | "published" | "unpublished";

const revision = (version: number, status: Status) => ({
    id: `e1#000${version}`,
    meta: { version, status, title: "E1", locked: status !== "draft" }
});

/** A form that keeps its data in an observable box, like the real one does. */
const createForm = () => {
    const data = observable.box<Record<string, unknown>>({}, { deep: false });
    const focusField = vi.fn();
    return {
        focusField,
        setData: (values: Record<string, unknown>) => runInAction(() => data.set(values)),
        getData: () => data.get(),
        reset: () => undefined,
        get vm() {
            return {
                getData: () => data.get(),
                setData: (values: Record<string, unknown>) => runInAction(() => data.set(values)),
                focusField
            };
        }
    };
};

interface SetupParams {
    /** Newest first, as the revision list keeps them. */
    revisions: ReturnType<typeof revision>[];
    openVersion: number | null;
    values: Record<string, Record<string, unknown>>;
    failing?: string[];
    /** Local storage, shared between presenters to act like a reload. */
    storage?: Map<string, unknown>;
}

const setup = ({
    revisions,
    openVersion,
    values,
    failing = [],
    storage = new Map<string, unknown>()
}: SetupParams) => {
    const openRevision = revisions.find(r => r.meta.version === openVersion);
    const currentForm = createForm();
    if (openRevision) {
        currentForm.setData(values[openRevision.id]);
    }

    const formState = observable(
        {
            entry: openRevision ? { ...openRevision, values: values[openRevision.id] } : null,
            form: openRevision ? currentForm.vm : null
        },
        {},
        { deep: false }
    );
    const revisionsState = observable({ revisions }, {}, { deep: false });

    const getEntry = vi.fn(async ({ id }: { id: string }) => {
        if (failing.includes(id)) {
            return Result.fail(DomainError.from(new Error(`Revision ${id} failed.`)));
        }
        return Result.ok({ id, values: values[id] });
    });

    const container = new Container();
    container.registerInstance(LocalStorage, {
        get: (key: string) => storage.get(key) ?? null,
        set: (key: string, value: unknown) => storage.set(key, value),
        remove: (key: string) => storage.delete(key),
        clear: () => storage.clear(),
        keys: () => [...storage.keys()]
    } as unknown as LocalStorage.Interface);
    container.registerInstance(ContentEntryFormPresenter, {
        get vm() {
            return formState;
        }
    } as unknown as ContentEntryFormPresenter.Interface);
    container.registerInstance(RevisionsListPresenter, {
        get vm() {
            return revisionsState;
        }
    } as unknown as RevisionsListPresenter.Interface);
    container.registerInstance(GetRevisionUseCase, {
        execute: getEntry
    } as unknown as GetRevisionUseCase.Interface);
    container.registerInstance(CmsModelContext, {
        getModel: () => ({
            modelId: "article",
            fields: [
                { id: "title", fieldId: "title", type: "text" },
                { id: "body", fieldId: "body", type: "long-text" }
            ]
        })
    } as unknown as CmsModelContext.Interface);
    container.registerInstance(ContentEntryFormFactory, {
        create: (_model: unknown, formValues: Record<string, unknown>) => {
            const form = createForm();
            form.setData(formValues);
            return form;
        }
    } as unknown as ContentEntryFormFactory.Interface);
    const treeChanges: unknown[] = [];
    const treeChangedOnly: boolean[] = [];
    container.registerInstance(LayoutTreePresenter, {
        setChanges: (changes: unknown) => treeChanges.push(changes),
        setChangedOnly: (changedOnly: boolean) => treeChangedOnly.push(changedOnly)
    } as unknown as LayoutTreePresenter.Interface);
    container.register(CompareModePresenter);

    const presenter = container.resolve(Abstraction);
    const loaded = () => when(() => presenter.vm.diff !== null || presenter.vm.error !== null);

    return {
        presenter,
        storage,
        getEntry,
        currentForm,
        revisionsState,
        loaded,
        treeChanges,
        treeChangedOnly
    };
};

const values = {
    "e1#0001": { title: "One", body: "Body" },
    "e1#0002": { title: "Two", body: "Body" },
    "e1#0003": { title: "Three", body: "Body" }
};

describe("CompareModePresenter", () => {
    it("is not available for a new entry", () => {
        const { presenter } = setup({ revisions: [], openVersion: null, values: {} });
        presenter.enable();
        expect(presenter.vm.available).toBe(false);
        expect(presenter.vm.enabled).toBe(false);
    });

    it("compares the open revision with the published one by default", async () => {
        const { presenter, getEntry, loaded } = setup({
            revisions: [revision(3, "draft"), revision(2, "published"), revision(1, "unpublished")],
            openVersion: 3,
            values
        });

        presenter.enable();
        await loaded();

        expect(getEntry).toHaveBeenCalledTimes(1);
        expect(getEntry.mock.calls[0][0].id).toBe("e1#0002");
        expect(presenter.vm.baselineRevisionId).toBe("e1#0002");
        expect(presenter.vm.baselineOptions.map(r => r.id)).toEqual(["e1#0002", "e1#0001"]);
        expect(Object.fromEntries(presenter.vm.diff!.current)).toEqual({ title: "changed" });
    });

    it("uses the newest older revision when the open one is the published one", async () => {
        const { presenter, loaded } = setup({
            revisions: [revision(3, "draft"), revision(2, "published"), revision(1, "unpublished")],
            openVersion: 2,
            values
        });

        presenter.enable();
        await loaded();

        expect(presenter.vm.baselineRevisionId).toBe("e1#0001");
    });

    it("has no baseline when the entry has one revision", () => {
        const { presenter, getEntry } = setup({
            revisions: [revision(1, "draft")],
            openVersion: 1,
            values
        });

        presenter.enable();

        expect(presenter.vm.enabled).toBe(true);
        expect(presenter.vm.baselineRevisionId).toBeNull();
        expect(presenter.vm.diff).toBeNull();
        expect(getEntry).not.toHaveBeenCalled();
    });

    it("waits for the revision list before it loads the default baseline", async () => {
        const revisions = [revision(2, "draft"), revision(1, "published")];
        const { presenter, revisionsState, getEntry, loaded } = setup({
            revisions,
            openVersion: 2,
            values
        });
        // The entry is open, but its revisions are still loading.
        runInAction(() => {
            revisionsState.revisions = [];
        });

        presenter.enable();
        expect(getEntry).not.toHaveBeenCalled();

        runInAction(() => {
            revisionsState.revisions = revisions;
        });
        await loaded();

        expect(getEntry.mock.calls[0][0].id).toBe("e1#0001");
    });

    it("loads a picked baseline and keeps loaded ones", async () => {
        const { presenter, getEntry, loaded } = setup({
            revisions: [revision(3, "draft"), revision(2, "published"), revision(1, "unpublished")],
            openVersion: 3,
            values
        });

        presenter.enable();
        await loaded();

        presenter.selectBaseline("e1#0001");
        expect(presenter.vm.diff).toBeNull();
        await loaded();
        expect(presenter.vm.baselineRevisionId).toBe("e1#0001");

        presenter.selectBaseline("e1#0002");
        expect(presenter.vm.diff).not.toBeNull();
        expect(getEntry).toHaveBeenCalledTimes(2);
    });

    it("follows unsaved changes in the open form", async () => {
        const { presenter, currentForm, loaded } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values: { "e1#0001": { title: "Same" }, "e1#0002": { title: "Same" } }
        });

        presenter.enable();
        await loaded();
        expect(presenter.vm.diff!.hasChanges).toBe(false);

        currentForm.setData({ title: "Edited" });
        expect(Object.fromEntries(presenter.vm.diff!.current)).toEqual({ title: "changed" });
    });

    it("shows the error when the baseline fails to load", async () => {
        const { presenter, loaded } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values,
            failing: ["e1#0001"]
        });

        presenter.enable();
        await loaded();

        expect(presenter.vm.error).toBe("Revision e1#0001 failed.");
        expect(presenter.vm.diff).toBeNull();
    });

    it("forgets everything on dispose", async () => {
        const { presenter, getEntry, loaded } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values
        });

        presenter.enable();
        await loaded();
        presenter.dispose();

        expect(presenter.vm.enabled).toBe(false);
        expect(presenter.vm.diff).toBeNull();

        presenter.enable();
        await loaded();
        expect(getEntry).toHaveBeenCalledTimes(2);
    });

    it("gives the layout tree the changes of the open revision, and clears them", async () => {
        const { presenter, loaded, treeChanges } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values
        });

        presenter.enable();
        await loaded();
        const marked = treeChanges.at(-1) as ReadonlyMap<string, string>;
        expect(Object.fromEntries(marked)).toEqual({ title: "changed" });

        presenter.disable();
        expect(treeChanges.at(-1)).toBeNull();
    });

    it("shows only changed fields in the forms and the layout tree while compare mode is on", async () => {
        const { presenter, loaded, treeChangedOnly } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values
        });

        presenter.enable();
        await loaded();
        expect(presenter.vm.changedOnly).toBe(false);

        presenter.setChangedOnly(true);
        expect(presenter.vm.changedOnly).toBe(true);
        expect(treeChangedOnly.at(-1)).toBe(true);

        presenter.disable();
        expect(treeChangedOnly.at(-1)).toBe(false);

        presenter.dispose();
        expect(presenter.vm.changedOnly).toBe(false);
    });

    it("exposes the loaded baseline as a form", async () => {
        const { presenter, loaded } = setup({
            revisions: [revision(2, "draft"), revision(1, "published")],
            openVersion: 2,
            values
        });

        presenter.enable();
        expect(presenter.vm.baselineForm).toBeNull();
        await loaded();
        expect(presenter.vm.baselineForm?.getData()).toEqual(values["e1#0001"]);
    });

    describe("the list of changes", () => {
        const changedValues = {
            "e1#0001": { title: "One", body: "Body" },
            "e1#0002": { title: "Two", body: "Other" }
        };

        const open = async (storage?: Map<string, unknown>) => {
            const result = setup({
                revisions: [revision(2, "draft"), revision(1, "published")],
                openVersion: 2,
                values: changedValues,
                storage
            });
            result.presenter.enable();
            await result.loaded();
            return result;
        };

        it("lists the changes, none of them active", async () => {
            const { presenter } = await open();
            expect(presenter.vm.changes.map(change => change.currentPath)).toEqual([
                "title",
                "body"
            ]);
            expect(presenter.vm.activeIndex).toBe(-1);
        });

        it("goes to the next change and focuses its field in the form", async () => {
            const { presenter, currentForm } = await open();

            presenter.next();
            expect(presenter.vm.activeIndex).toBe(0);
            expect(currentForm.focusField).toHaveBeenLastCalledWith("title");

            presenter.next();
            expect(presenter.vm.activeIndex).toBe(1);
            expect(currentForm.focusField).toHaveBeenLastCalledWith("body");
        });

        it("wraps around at both ends", async () => {
            const { presenter } = await open();

            presenter.previous();
            expect(presenter.vm.activeIndex).toBe(1);

            presenter.next();
            expect(presenter.vm.activeIndex).toBe(0);
        });

        it("counts the changes marked as viewed", async () => {
            const { presenter } = await open();
            const [title] = presenter.vm.changes;

            presenter.setViewed([title.id], true);
            expect(presenter.vm.viewedCount).toBe(1);
            expect(presenter.isViewed(presenter.vm.changes[0])).toBe(true);

            presenter.setViewed([title.id], false);
            expect(presenter.vm.viewedCount).toBe(0);
        });

        it("skips viewed changes when it goes to the next one", async () => {
            const { presenter } = await open();
            presenter.setViewed([presenter.vm.changes[0].id], true);

            presenter.next();
            expect(presenter.vm.activeIndex).toBe(1);
            presenter.next();
            expect(presenter.vm.activeIndex).toBe(1);
            presenter.previous();
            expect(presenter.vm.activeIndex).toBe(1);
        });

        it("goes through every change once all of them are viewed", async () => {
            const { presenter } = await open();
            presenter.setViewed(
                presenter.vm.changes.map(change => change.id),
                true
            );

            presenter.next();
            expect(presenter.vm.activeIndex).toBe(0);
            presenter.next();
            expect(presenter.vm.activeIndex).toBe(1);
        });

        it("makes a viewed field a change again when it is edited", async () => {
            const { presenter, currentForm } = await open();
            presenter.setViewed([presenter.vm.changes[0].id], true);

            currentForm.setData({ title: "Two, edited", body: "Other" });
            expect(presenter.isViewed(presenter.vm.changes[0])).toBe(false);
            expect(presenter.vm.viewedCount).toBe(0);
        });

        it("keeps what was viewed for each baseline", async () => {
            const { presenter, loaded } = setup({
                revisions: [revision(3, "draft"), revision(2, "draft"), revision(1, "published")],
                openVersion: 2,
                values: { ...changedValues, "e1#0003": { title: "Three", body: "Other" } }
            });
            presenter.enable();
            await loaded();
            presenter.setViewed([presenter.vm.changes[0].id], true);

            presenter.selectBaseline("e1#0003");
            expect(presenter.vm.viewedCount).toBe(0);
            presenter.selectBaseline("e1#0001");
            expect(presenter.vm.viewedCount).toBe(1);
        });

        it("remembers what was viewed after a reload", async () => {
            const first = await open();
            first.presenter.setViewed([first.presenter.vm.changes[0].id], true);
            expect([...first.storage.keys()]).toEqual(["cms-entry-compare/viewed/e1#0002/e1#0001"]);

            const second = await open(first.storage);
            expect(second.presenter.vm.viewedCount).toBe(1);
            expect(second.presenter.isViewed(second.presenter.vm.changes[0])).toBe(true);
        });

        it("removes the saved state when nothing is viewed any more", async () => {
            const { presenter, storage } = await open();
            const ids = [presenter.vm.changes[0].id];

            presenter.setViewed(ids, true);
            presenter.setViewed(ids, false);
            expect(storage.size).toBe(0);
        });

        it("shows the active change at the same field of the baseline", async () => {
            const { presenter } = await open();

            presenter.next();
            expect(presenter.vm.activePath).toBe("title");
            expect(presenter.vm.activeBaselinePath).toBe("title");
            expect(presenter.vm.baselineForm?.focusField).toHaveBeenLastCalledWith("title");
        });
    });

    describe("restoring a change", () => {
        const open = async (
            baselineValues: Record<string, unknown>,
            currentValues: Record<string, unknown>
        ) => {
            const result = setup({
                revisions: [revision(2, "draft"), revision(1, "published")],
                openVersion: 2,
                values: { "e1#0001": baselineValues, "e1#0002": currentValues }
            });
            result.presenter.enable();
            await result.loaded();
            return result;
        };

        it("gives an edited field its old value back", async () => {
            const { presenter, currentForm } = await open(
                { title: "One", body: "Body" },
                { title: "Two", body: "Body" }
            );
            const [change] = presenter.vm.changes;

            presenter.restore(change.id);

            expect(currentForm.getData()).toEqual({ title: "One", body: "Body" });
            expect(presenter.vm.changes).toEqual([]);
        });

        it("cannot restore a moved item", async () => {
            const { presenter } = await open({}, {});
            const moved = { kind: "moved" } as Parameters<typeof presenter.canRestore>[0];
            expect(presenter.canRestore(moved)).toBe(false);
        });
    });
});
