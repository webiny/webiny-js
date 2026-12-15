import cloneDeep from "lodash/cloneDeep.js";
import get from "lodash/get.js";
import set from "lodash/set.js";
import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { FormModel } from "@webiny/app-admin";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { LayoutTreePresenter } from "@webiny/app-admin/features/formModel/layoutTree/abstractions.js";
import type { CmsContentEntryRevision } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { GetRevisionUseCase } from "~/features/contentEntry/getRevision/abstractions.js";
import { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { ContentEntryFormFactory } from "~/presentation/contentEntries/form/abstractions.js";
import { ContentEntryFormPresenter } from "~/presentation/contentEntries/form/abstractions.js";
import { RevisionsListPresenter } from "~/presentation/contentEntries/revisionsList/abstractions.js";
import { CompareModePresenter as Abstraction } from "./abstractions.js";

const VIEWED_KEY = "cms-entry-compare/viewed";

/** What a change was when it was marked as viewed. Another value makes it a new change. */
const viewedStamp = (change: IEntryChange): string => {
    return JSON.stringify([change.baselineValue ?? null, change.currentValue ?? null]);
};

class CompareModePresenterImpl implements Abstraction.Interface {
    private enabled = false;
    private selectedBaselineId: string | null = null;
    private loadingId: string | null = null;
    private error: string | null = null;
    private changedOnly = false;
    /**
     * The changes marked as viewed against the current baseline: change id to the values the
     * change had then. Kept in local storage for each pair of revisions.
     */
    private viewed = new Map<string, string>();
    private activeChangeId: string | null = null;
    /** Revisions other than the latest draft never change, so a loaded one is kept. */
    private baselineForms = new Map<string, FormModel.Interface>();

    constructor(
        private formPresenter: ContentEntryFormPresenter.Interface,
        private revisionsPresenter: RevisionsListPresenter.Interface,
        private getRevisionUseCase: GetRevisionUseCase.Interface,
        private modelContext: CmsModelContext.Interface,
        private formFactory: ContentEntryFormFactory.Interface,
        private layoutTree: LayoutTreePresenter.Interface,
        private localStorage: LocalStorage.Interface
    ) {
        makeAutoObservable<
            CompareModePresenterImpl,
            | "formPresenter"
            | "revisionsPresenter"
            | "getRevisionUseCase"
            | "modelContext"
            | "formFactory"
            | "layoutTree"
            | "localStorage"
        >(this, {
            formPresenter: false,
            revisionsPresenter: false,
            getRevisionUseCase: false,
            modelContext: false,
            formFactory: false,
            layoutTree: false,
            localStorage: false,
            vm: computed
        });

        // The baseline loads when compare mode is on and the baseline is known. The default
        // baseline is only known once the revision list is in, which may be after `enable()`.
        reaction(
            () => (this.enabled ? this.baselineId : null),
            revisionId => {
                if (revisionId) {
                    this.loadBaseline(revisionId);
                }
            }
        );

        // The editor's layout tree marks the fields of the open revision that changed.
        reaction(
            () => this.diff?.current ?? null,
            changes => this.layoutTree.setChanges(changes),
            { fireImmediately: true }
        );

        // What was viewed is read back for each pair of revisions compared.
        reaction(
            () => (this.enabled ? this.viewedKey : null),
            key => this.loadViewed(key),
            { fireImmediately: true }
        );

        // "Changed" in the compare toolbar filters the layout tree the same way as the forms.
        reaction(
            () => this.enabled && this.changedOnly,
            changedOnly => this.layoutTree.setChangedOnly(changedOnly),
            { fireImmediately: true }
        );
    }

    get vm(): Abstraction.ViewModel {
        const baselineId = this.baselineId;
        const changes = this.diff ? [...this.diff.changes] : [];
        const activeIndex = changes.findIndex(change => change.id === this.activeChangeId);

        return {
            available: this.currentRevisionId !== null,
            enabled: this.enabled,
            loading: this.enabled && this.loadingId !== null && this.loadingId === baselineId,
            error: this.enabled ? this.error : null,
            currentRevisionId: this.currentRevisionId,
            baselineRevisionId: baselineId,
            baselineOptions: this.baselineOptions,
            baselineForm: (baselineId && this.baselineForms.get(baselineId)?.vm) || null,
            diff: this.diff,
            changedOnly: this.changedOnly,
            changes,
            viewedCount: changes.filter(change => this.isViewed(change)).length,
            activeChangeId: activeIndex === -1 ? null : this.activeChangeId,
            activeIndex,
            activePath: activeIndex === -1 ? null : this.focusPath(changes[activeIndex]),
            activeBaselinePath: activeIndex === -1 ? null : this.baselinePath(changes[activeIndex])
        };
    }

    enable(): void {
        if (this.currentRevisionId === null) {
            return;
        }
        this.enabled = true;
    }

    disable(): void {
        this.enabled = false;
    }

    toggle(): void {
        if (this.enabled) {
            this.disable();
            return;
        }
        this.enable();
    }

    selectBaseline(revisionId: string): void {
        this.selectedBaselineId = revisionId;
        this.activeChangeId = null;
    }

    setChangedOnly(changedOnly: boolean): void {
        this.changedOnly = changedOnly;
    }

    goTo(changeId: string): void {
        const change = this.diff?.changes.find(item => item.id === changeId);
        if (!change) {
            return;
        }
        this.activeChangeId = changeId;
        const path = this.focusPath(change);
        if (path) {
            this.formPresenter.vm.form?.focusField(path);
        }
        // The baseline opens the item the change is in and scrolls to it as well.
        const baselinePath = this.baselinePath(change);
        const baselineForm = this.baselineId ? this.baselineForms.get(this.baselineId) : undefined;
        if (baselinePath && baselineForm) {
            baselineForm.focusField(baselinePath);
        }
    }

    next(): void {
        this.step(1);
    }

    isViewed(change: IEntryChange): boolean {
        return this.viewed.get(change.id) === viewedStamp(change);
    }

    setViewed(changeIds: string[], viewed: boolean): void {
        const ids = new Set(changeIds);
        for (const change of this.diff?.changes ?? []) {
            if (!ids.has(change.id)) {
                continue;
            }
            if (viewed) {
                this.viewed.set(change.id, viewedStamp(change));
            } else {
                this.viewed.delete(change.id);
            }
        }
        const key = this.viewedKey;
        if (!key) {
            return;
        }
        if (this.viewed.size === 0) {
            this.localStorage.remove(key);
            return;
        }
        this.localStorage.set(key, Object.fromEntries(this.viewed));
    }

    /** The local storage key of what was viewed in this pair of revisions. */
    private get viewedKey(): string | null {
        const currentId = this.currentRevisionId;
        const baselineId = this.baselineId;
        if (!currentId || !baselineId) {
            return null;
        }
        return `${VIEWED_KEY}/${currentId}/${baselineId}`;
    }

    private loadViewed(key: string | null): void {
        const saved = key ? this.localStorage.get<Record<string, string>>(key) : null;
        this.viewed = new Map(saved && typeof saved === "object" ? Object.entries(saved) : []);
    }

    canRestore(change: IEntryChange): boolean {
        return change.kind !== "moved" && !!this.formPresenter.vm.form;
    }

    restore(changeId: string): void {
        const change = this.diff?.changes.find(item => item.id === changeId);
        const form = this.formPresenter.vm.form;
        if (!change || !form || !this.canRestore(change)) {
            return;
        }
        const data = cloneDeep(form.getData());
        if (change.kind === "changed" && change.currentPath) {
            set(data, change.currentPath, cloneDeep(change.baselineValue));
        } else if (change.item) {
            const listPath = change.item.listPath.current;
            const list = [...((get(data, listPath) as unknown[] | undefined) ?? [])];
            if (change.kind === "removed" && change.item.baselineIndex !== null) {
                const index = Math.min(change.item.baselineIndex, list.length);
                list.splice(index, 0, cloneDeep(change.baselineValue));
            } else if (change.kind === "added" && change.item.currentIndex !== null) {
                list.splice(change.item.currentIndex, 1);
            }
            set(data, listPath, list);
        }
        form.setData(data, { dirty: true });
        if (this.activeChangeId === changeId) {
            this.activeChangeId = null;
        }
    }

    previous(): void {
        this.step(-1);
    }

    dispose(): void {
        this.enabled = false;
        this.selectedBaselineId = null;
        this.loadingId = null;
        this.error = null;
        this.changedOnly = false;
        this.activeChangeId = null;
        this.viewed.clear();
        this.baselineForms.clear();
    }

    /**
     * Moves to the next or the previous change that is not viewed, and wraps around at the ends.
     * When every change is viewed, it moves through all of them.
     */
    private step(direction: 1 | -1): void {
        const all = this.diff?.changes ?? [];
        const pending = all.filter(change => !this.isViewed(change));
        const changes = pending.length > 0 ? pending : all;
        if (changes.length === 0) {
            return;
        }
        const index = changes.findIndex(change => change.id === this.activeChangeId);
        let nextIndex = index + direction;
        if (index === -1) {
            nextIndex = direction === 1 ? 0 : changes.length - 1;
            // From a viewed change, the next one is the first pending change after it.
            const activeIndex = all.findIndex(change => change.id === this.activeChangeId);
            if (activeIndex !== -1) {
                const after = changes.filter(change => all.indexOf(change) > activeIndex);
                const before = changes.filter(change => all.indexOf(change) < activeIndex);
                const target =
                    direction === 1 ? (after[0] ?? changes[0]) : (before.at(-1) ?? changes.at(-1));
                this.goTo(target!.id);
                return;
            }
        }
        nextIndex = (nextIndex + changes.length) % changes.length;
        this.goTo(changes[nextIndex].id);
    }

    /**
     * The form field a change is shown at: the field itself, the first field of an added or moved
     * item, and the list a removed item was in.
     */
    private focusPath(change: IEntryChange): string | null {
        if (change.kind === "removed") {
            return change.item?.listPath.current ?? null;
        }
        return this.firstFieldOf(change, change.currentPath);
    }

    /**
     * The baseline field a change is shown at: the field itself, the first field of a removed or
     * moved item, and the list an added item went into.
     */
    private baselinePath(change: IEntryChange): string | null {
        if (change.kind === "added") {
            return change.item?.listPath.baseline ?? null;
        }
        return this.firstFieldOf(change, change.baselinePath);
    }

    /** For a list item, the path of its first field, which the form can focus. */
    private firstFieldOf(change: IEntryChange, path: string | null): string | null {
        if (change.kind === "changed" || !path) {
            return path;
        }
        const fields = change.template?.fields ?? change.field.settings?.fields ?? [];
        const first = fields[0];
        return first ? `${path}.${first.fieldId}` : path;
    }

    private get currentRevisionId(): string | null {
        return this.formPresenter.vm.entry?.id ?? null;
    }

    private get baselineOptions(): CmsContentEntryRevision[] {
        const currentId = this.currentRevisionId;
        return this.revisionsPresenter.vm.revisions.filter(revision => revision.id !== currentId);
    }

    /**
     * The picked revision, or by default the published one. When the open revision is the
     * published one, or nothing is published, it is the newest revision older than the open one.
     */
    private get baselineId(): string | null {
        const options = this.baselineOptions;
        const selected = this.selectedBaselineId;
        if (selected && options.some(revision => revision.id === selected)) {
            return selected;
        }

        const published = options.find(revision => revision.meta.status === "published");
        if (published) {
            return published.id;
        }

        const currentVersion = this.formPresenter.vm.entry?.meta?.version ?? Infinity;
        const older = options.find(revision => revision.meta.version < currentVersion);
        return older?.id ?? null;
    }

    private get diff(): EntryDiff | null {
        if (!this.enabled) {
            return null;
        }
        const baselineId = this.baselineId;
        const baselineForm = baselineId ? this.baselineForms.get(baselineId) : undefined;
        const currentForm = this.formPresenter.vm.form;
        if (!baselineForm || !currentForm) {
            return null;
        }
        const model = this.modelContext.getModel();
        const baselineValues = baselineForm.getData();
        const currentValues = currentForm.getData();
        return EntryDiff.compare(model.fields, baselineValues, currentValues);
    }

    private async loadBaseline(revisionId: string): Promise<void> {
        if (this.baselineForms.has(revisionId) || this.loadingId === revisionId) {
            return;
        }

        this.loadingId = revisionId;
        this.error = null;
        const model = this.modelContext.getModel();
        const result = await this.getRevisionUseCase.execute({ model, id: revisionId });

        runInAction(() => {
            if (this.loadingId !== revisionId) {
                // Disposed, or another baseline was picked meanwhile.
                return;
            }
            this.loadingId = null;
            if (result.isFail()) {
                this.error = result.error.message;
                return;
            }
            const form = this.formFactory.create(model, result.value.values);
            this.baselineForms.set(revisionId, form);
        });
    }
}

export const CompareModePresenter = Abstraction.createImplementation({
    implementation: CompareModePresenterImpl,
    dependencies: [
        ContentEntryFormPresenter,
        RevisionsListPresenter,
        GetRevisionUseCase,
        CmsModelContext,
        ContentEntryFormFactory,
        LayoutTreePresenter,
        LocalStorage
    ]
});
