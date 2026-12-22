import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { WbPageData } from "~/admin/domain/WbPageData.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { SearchPagesUseCase } from "~/admin/features/SearchPages/abstractions/index.js";
import { GetPagesByEntryIdsUseCase } from "~/admin/features/GetPagesByEntryIds/abstractions/index.js";
import { WbPageFormPresenter as Abstraction } from "./abstractions.js";
import type { WbPageAutoCompleteOption } from "./abstractions.js";
import type { WbPageFormInput } from "./abstractions.js";
import type { WbPageFormVm } from "./abstractions.js";
import type { WbPagePickedState } from "./abstractions.js";
import type { WbPageSelection } from "./abstractions.js";

const DEBOUNCE_MS = 300;

class WbPageFormPresenterImpl implements Abstraction.Interface {
    private search = "";
    private options: WbPageOption[] = [];
    private searching = false;
    private searchError: string | null = null;
    private picked: WbPageOption | null = null;
    private pickedState: WbPagePickedState = "none";
    /** The stored id the presenter follows; `undefined` until `init` (and after `dispose`). */
    private entryId: string | null | undefined = undefined;
    /** The menu language searches and reads use. */
    private language: string | null = null;
    /** A search ran (or is due): a language change runs it again. */
    private searched = false;
    private onTargetTitle: (title: string | null) => void = () => undefined;
    /** Each search and keystroke takes the next number; an older answer is dropped. */
    private searchSequence = 0;
    /** Each read, pick and stored id change takes the next number; an older read is dropped. */
    private readSequence = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private readonly searchPages: SearchPagesUseCase.Interface,
        private readonly getPages: GetPagesByEntryIdsUseCase.Interface
    ) {
        makeAutoObservable<
            WbPageFormPresenterImpl,
            | "search"
            | "options"
            | "searching"
            | "searchError"
            | "picked"
            | "pickedState"
            | "entryId"
            | "language"
            | "searched"
            | "onTargetTitle"
            | "searchSequence"
            | "readSequence"
            | "timer"
            | "searchPages"
            | "getPages"
        >(this, {
            vm: computed,
            search: true,
            options: observableRef,
            searching: true,
            searchError: true,
            picked: observableRef,
            pickedState: true,
            entryId: true,
            language: false,
            searched: false,
            onTargetTitle: false,
            searchSequence: false,
            readSequence: false,
            timer: false,
            searchPages: false,
            getPages: false
        });
    }

    get vm(): WbPageFormVm {
        return {
            search: this.search,
            options: this.options,
            searching: this.searching,
            searchError: this.searchError,
            picked: this.picked,
            pickedState: this.pickedState,
            fieldValue: this.fieldValue(),
            fieldOptions: this.fieldOptions(),
            found: this.pickedState === "found" ? this.picked : null
        };
    }

    init(input: WbPageFormInput): void {
        this.onTargetTitle = input.onTargetTitle;
        if (input.entryId === this.entryId && input.language === this.language) {
            return;
        }
        // A new language reads the page again, so its language mark follows the menu.
        const languageChanged = input.language !== this.language;
        this.entryId = input.entryId;
        this.language = input.language;
        if (languageChanged) {
            this.searchAgain();
        }
        this.readSequence += 1;
        if (input.entryId === null) {
            this.picked = null;
            this.pickedState = "none";
            this.onTargetTitle(null);
            return;
        }
        // The page just picked: the search answer already holds it.
        if (!languageChanged && this.picked?.entryId === input.entryId) {
            this.pickedState = "found";
            return;
        }
        this.picked = null;
        void this.read(input.entryId);
    }

    setSearch(text: string): void {
        this.search = text;
        this.searched = true;
        // Searching from the keystroke on, so the empty message does not show during the debounce.
        this.searching = true;
        this.clearTimer();
        this.searchSequence += 1;
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.runSearch(text);
        }, DEBOUNCE_MS);
    }

    pick(option: WbPageOption): WbPageSelection {
        this.readSequence += 1;
        this.entryId = option.entryId;
        this.picked = option;
        this.pickedState = "found";
        const title = option.title || null;
        this.onTargetTitle(title);
        const data: WbPageData = { entryId: option.entryId, rootEntryId: option.rootEntryId };
        return { data, title };
    }

    select(value: string): WbPageSelection | null {
        if (value === this.entryId) {
            return null;
        }
        const page = this.fieldOptions().find(option => option.value === value)?.item;
        if (!page) {
            return { data: {}, title: null };
        }
        return this.pick(page);
    }

    dispose(): void {
        this.clearTimer();
        this.searchSequence += 1;
        this.readSequence += 1;
        this.searching = false;
        /*
         * Forgets the followed id, so the next `init` (a remount under StrictMode or Fast Refresh)
         * follows the stored page again: it keeps the page it already holds for that id, else reads
         * it (a read cut off here is dropped).
         */
        this.entryId = undefined;
    }

    private fieldValue(): string | undefined {
        if (!this.entryId || this.pickedState === "none") {
            return undefined;
        }
        return this.entryId;
    }

    private fieldOptions(): WbPageAutoCompleteOption[] {
        const options = this.options.map(WbPageFormPresenterImpl.toOption);
        const value = this.fieldValue();
        if (!value || this.search !== "" || this.options.some(page => page.entryId === value)) {
            return options;
        }
        if (this.picked) {
            return [WbPageFormPresenterImpl.toOption(this.picked), ...options];
        }
        return [{ label: value, value }, ...options];
    }

    private async runSearch(text: string): Promise<void> {
        this.searchSequence += 1;
        const sequence = this.searchSequence;
        this.searching = true;
        const result = await this.searchPages.execute(text, this.language);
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

    /** One read of the stored page: its published title, path and tags. */
    private async read(entryId: string): Promise<void> {
        const sequence = this.readSequence;
        this.pickedState = "loading";
        const result = await this.getPages.execute([entryId], this.language);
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
        const page = result.value.find(item => item.entryId === entryId) ?? null;
        runInAction(() => {
            this.picked = page;
            this.pickedState = page ? "found" : "missing";
        });
        this.onTargetTitle(page?.title || null);
    }

    /** Drops the old language's results and pending search, then searches the text again. */
    private searchAgain(): void {
        this.clearTimer();
        this.searchSequence += 1;
        this.options = [];
        this.searchError = null;
        this.searching = false;
        if (this.searched) {
            void this.runSearch(this.search);
        }
    }

    private clearTimer(): void {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private static toOption(page: WbPageOption): WbPageAutoCompleteOption {
        return { label: page.title, value: page.entryId, item: page };
    }
}

export const WbPageFormPresenter = Abstraction.createImplementation({
    implementation: WbPageFormPresenterImpl,
    dependencies: [SearchPagesUseCase, GetPagesByEntryIdsUseCase]
});
