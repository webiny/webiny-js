import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { CmsEntryData } from "~/admin/domain/CmsEntryData.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { CmsEntryTargetTitle } from "~/admin/domain/CmsEntryTargetTitle.js";
import { SearchEntriesUseCase } from "~/admin/features/SearchEntries/abstractions/index.js";
import { GetEntriesByIdsUseCase } from "~/admin/features/GetEntriesByIds/abstractions/index.js";
import { CmsEntryFormPresenter as Abstraction } from "./abstractions.js";
import type { CmsEntryAutoCompleteOption } from "./abstractions.js";
import type { CmsEntryFormInput } from "./abstractions.js";
import type { CmsEntryFormVm } from "./abstractions.js";
import type { CmsEntryPickedState } from "./abstractions.js";
import type { CmsEntrySelection } from "./abstractions.js";

const DEBOUNCE_MS = 300;

class CmsEntryFormPresenterImpl implements Abstraction.Interface {
    private search = "";
    private options: CmsEntryOption[] = [];
    private searching = false;
    private searchError: string | null = null;
    private picked: CmsEntryOption | null = null;
    private pickedState: CmsEntryPickedState = "none";
    private modelMissing = false;
    /** The stored model the presenter follows; `undefined` until `init` (and after `dispose`). */
    private modelId: string | null | undefined = undefined;
    /** The stored id the presenter follows; `undefined` until `init` (and after `dispose`). */
    private entryId: string | null | undefined = undefined;
    private onTargetTitle: (title: string | null) => void = () => undefined;
    /** Each search, keystroke and model change takes the next number; an older answer is dropped. */
    private searchSequence = 0;
    /** Each read, pick and stored id change takes the next number; an older read is dropped. */
    private readSequence = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private readonly searchEntries: SearchEntriesUseCase.Interface,
        private readonly getEntries: GetEntriesByIdsUseCase.Interface
    ) {
        makeAutoObservable<
            CmsEntryFormPresenterImpl,
            | "search"
            | "options"
            | "searching"
            | "searchError"
            | "picked"
            | "pickedState"
            | "modelMissing"
            | "modelId"
            | "entryId"
            | "onTargetTitle"
            | "searchSequence"
            | "readSequence"
            | "timer"
            | "searchEntries"
            | "getEntries"
        >(this, {
            vm: computed,
            search: true,
            options: observableRef,
            searching: true,
            searchError: true,
            picked: observableRef,
            pickedState: true,
            modelMissing: true,
            modelId: true,
            entryId: true,
            onTargetTitle: false,
            searchSequence: false,
            readSequence: false,
            timer: false,
            searchEntries: false,
            getEntries: false
        });
    }

    get vm(): CmsEntryFormVm {
        return {
            search: this.search,
            options: this.options,
            searching: this.searching,
            searchError: this.searchError,
            picked: this.picked,
            pickedState: this.pickedState,
            modelMissing: this.modelMissing,
            fieldValue: this.fieldValue(),
            fieldOptions: this.fieldOptions(),
            found: this.pickedState === "found" ? this.picked : null
        };
    }

    init(input: CmsEntryFormInput): void {
        this.onTargetTitle = input.onTargetTitle;
        if (input.modelId === this.modelId && input.entryId === this.entryId) {
            return;
        }
        if (input.modelId !== this.modelId) {
            // Another model's search answers do not apply.
            this.clearSearch();
            this.picked = null;
        }
        this.modelId = input.modelId;
        this.entryId = input.entryId;
        this.readSequence += 1;
        if (input.modelId === null || input.entryId === null) {
            this.picked = null;
            this.pickedState = "none";
            this.onTargetTitle(null);
            return;
        }
        // The entry just picked: the search answer already holds it.
        if (this.picked?.entryId === input.entryId) {
            this.pickedState = "found";
            return;
        }
        this.picked = null;
        void this.read(input.modelId, input.entryId);
    }

    setSearch(text: string): void {
        this.search = text;
        this.clearTimer();
        this.searchSequence += 1;
        const modelId = this.modelId;
        if (!modelId) {
            this.searching = false;
            return;
        }
        // Searching from the keystroke on, so the empty message does not show during the debounce.
        this.searching = true;
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.runSearch(modelId, text);
        }, DEBOUNCE_MS);
    }

    pick(option: CmsEntryOption): CmsEntryData {
        this.readSequence += 1;
        this.entryId = option.entryId;
        this.picked = option;
        this.pickedState = "found";
        const title = CmsEntryTargetTitle.from(option).toTitle();
        this.onTargetTitle(title);
        return { modelId: this.modelId ?? "", entryId: option.entryId };
    }

    select(value: string): CmsEntrySelection | null {
        if (value === this.entryId) {
            return null;
        }
        const entry = this.fieldOptions().find(option => option.value === value)?.item;
        if (!entry) {
            const data = this.modelId ? { modelId: this.modelId } : {};
            return { data, title: null };
        }
        const data = this.pick(entry);
        const title = CmsEntryTargetTitle.from(entry).toTitle();
        return { data, title };
    }

    setModel(modelId: string): CmsEntryData {
        this.resetModel(modelId);
        return { modelId };
    }

    setModelMissing(missing: boolean): void {
        this.modelMissing = missing;
    }

    clearModel(): void {
        this.resetModel(null);
        this.modelMissing = false;
    }

    dispose(): void {
        this.clearTimer();
        this.searchSequence += 1;
        this.readSequence += 1;
        this.searching = false;
        /*
         * Forgets the followed ids, so the next `init` (a remount under StrictMode or Fast Refresh)
         * follows the stored entry again: it keeps the entry it already holds for that id (same
         * model), else reads it (a read cut off here is dropped).
         */
        this.modelId = undefined;
        this.entryId = undefined;
        this.modelMissing = false;
    }

    private fieldValue(): string | undefined {
        if (!this.entryId || this.pickedState === "none") {
            return undefined;
        }
        return this.entryId;
    }

    private fieldOptions(): CmsEntryAutoCompleteOption[] {
        const options = this.options.map(CmsEntryFormPresenterImpl.toOption);
        const value = this.fieldValue();
        if (!value || this.search !== "" || this.options.some(entry => entry.entryId === value)) {
            return options;
        }
        if (this.picked) {
            return [CmsEntryFormPresenterImpl.toOption(this.picked), ...options];
        }
        return [{ label: value, value }, ...options];
    }

    private async runSearch(modelId: string, text: string): Promise<void> {
        this.searchSequence += 1;
        const sequence = this.searchSequence;
        this.searching = true;
        const result = await this.searchEntries.execute(modelId, text);
        if (sequence !== this.searchSequence) {
            return;
        }
        runInAction(() => {
            this.searching = false;
            if (result.isFail()) {
                this.options = [];
                this.searchError = result.error.message;
                return;
            }
            this.options = result.value;
            this.searchError = null;
        });
    }

    /** One read of the stored entry: its title and status. */
    private async read(modelId: string, entryId: string): Promise<void> {
        const sequence = this.readSequence;
        this.pickedState = "loading";
        const result = await this.getEntries.execute(modelId, [entryId]);
        if (sequence !== this.readSequence) {
            return;
        }
        if (result.isFail()) {
            runInAction(() => {
                this.pickedState = "failed";
            });
            this.onTargetTitle(null);
            return;
        }
        const entry = result.value.find(item => item.entryId === entryId) ?? null;
        runInAction(() => {
            this.picked = entry;
            this.pickedState = entry ? "found" : "missing";
        });
        const title = CmsEntryTargetTitle.from(entry).toTitle();
        this.onTargetTitle(title);
    }

    /** Follows another model with no entry: the search, the read and the title are dropped. */
    private resetModel(modelId: string | null): void {
        this.clearSearch();
        this.readSequence += 1;
        this.modelId = modelId;
        this.entryId = null;
        this.picked = null;
        this.pickedState = "none";
        this.onTargetTitle(null);
    }

    /** Drops the search text, its answer and any pending search. */
    private clearSearch(): void {
        this.clearTimer();
        this.searchSequence += 1;
        this.search = "";
        this.options = [];
        this.searching = false;
        this.searchError = null;
    }

    private clearTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private static toOption(entry: CmsEntryOption): CmsEntryAutoCompleteOption {
        return { label: entry.title, value: entry.entryId, item: entry };
    }
}

export const CmsEntryFormPresenter = Abstraction.createImplementation({
    implementation: CmsEntryFormPresenterImpl,
    dependencies: [SearchEntriesUseCase, GetEntriesByIdsUseCase]
});
