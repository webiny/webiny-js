import { makeAutoObservable, computed, runInAction } from "mobx";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { MAX_SLUG_LENGTH, MIN_SLUG_LENGTH, SLUG_PATTERN } from "~/shared/menuSlug.js";
import { NavigationMenuGatewayError } from "~/admin/domain/NavigationMenuGatewayError.js";
import { slugFromTitle } from "~/admin/domain/slugFromTitle.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions.js";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";
import { NewMenuPresenter as Abstraction } from "./abstractions.js";
import type {
    INewMenuPresenter,
    NewMenuIdentifierState,
    NewMenuViewModel
} from "./abstractions.js";

const SLUG_TAKEN = "NavigationMenus/MenuGroup/SlugTaken";
const CHECK_DEBOUNCE_MS = 300;
const SLUG_REGEX = new RegExp(SLUG_PATTERN);

/** No check answer yet for the current identifier. */
interface SlugCheckPending {
    kind: "pending";
}

/** The outcome of the check for the current identifier; "pending" until it answers. */
type SlugCheckState = NewMenuIdentifierState | SlugCheckPending;

const isValidSlug = (identifier: string): boolean => {
    return (
        identifier.length >= MIN_SLUG_LENGTH &&
        identifier.length <= MAX_SLUG_LENGTH &&
        SLUG_REGEX.test(identifier)
    );
};

class NewMenuPresenterImpl implements INewMenuPresenter {
    private isOpen = false;
    private title = "";
    private identifier = "";
    private identifierEdited = false;
    private language: string | null = null;
    private languageOptions: MenuLanguageOption[] = [];
    private creating = false;
    private error: string | null = null;
    private checkState: SlugCheckState = { kind: "pending" };
    private timer: ReturnType<typeof setTimeout> | null = null;
    /** Bumped on every identifier change and on close: an older response is ignored. */
    private checkSequence = 0;

    constructor(
        private readonly checkMenuSlug: CheckMenuSlugUseCase.Interface,
        private readonly createMenu: CreateMenuUseCase.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            NewMenuPresenterImpl,
            "checkMenuSlug" | "createMenu" | "listLanguages" | "timer" | "checkSequence"
        >(this, {
            vm: computed,
            checkMenuSlug: false,
            createMenu: false,
            listLanguages: false,
            timer: false,
            checkSequence: false
        });
    }

    get vm(): NewMenuViewModel {
        const identifierState = this.identifierState;
        return {
            open: this.isOpen,
            title: this.title,
            identifier: this.identifier,
            identifierEdited: this.identifierEdited,
            identifierState,
            language: this.language,
            languageOptions: this.languageOptions,
            creating: this.creating,
            error: this.error,
            canSubmit:
                identifierState.kind === "available" &&
                this.title.trim().length > 0 &&
                !this.creating
        };
    }

    private get identifierState(): NewMenuIdentifierState {
        if (!this.identifier) {
            return { kind: "missing" };
        }
        if (!isValidSlug(this.identifier)) {
            return { kind: "invalid" };
        }
        return this.checkState.kind === "pending" ? { kind: "checking" } : this.checkState;
    }

    open(): void {
        this.reset();
        this.isOpen = true;
        void this.loadLanguages();
    }

    close(): void {
        // A close while creating is ignored: no reset mid-create.
        if (this.creating) {
            return;
        }
        this.reset();
        this.isOpen = false;
    }

    setTitle(title: string): void {
        this.title = title;
        if (!this.identifierEdited) {
            this.changeIdentifier(slugFromTitle(title));
        }
    }

    setIdentifier(identifier: string): void {
        this.identifierEdited = true;
        this.changeIdentifier(identifier);
    }

    setLanguage(language: string | null): void {
        this.language = language;
    }

    async submit(): Promise<string | null> {
        if (!this.vm.canSubmit) {
            return null;
        }
        const slug = this.identifier;
        this.creating = true;
        this.error = null;

        try {
            const menuId = await this.createMenu.execute({
                title: this.title.trim(),
                slug,
                language: this.language
            });
            runInAction(() => {
                this.creating = false;
                this.close();
            });
            return menuId;
        } catch (error) {
            runInAction(() => {
                this.creating = false;
                if (error instanceof NavigationMenuGatewayError && error.code === SLUG_TAKEN) {
                    this.clearTimer();
                    this.checkState = { kind: "pending" };
                    void this.runCheck(slug, ++this.checkSequence);
                    return;
                }
                this.error = error instanceof Error ? error.message : String(error);
            });
            return null;
        }
    }

    private changeIdentifier(identifier: string): void {
        this.identifier = identifier;
        this.clearTimer();
        this.checkState = { kind: "pending" };
        const sequence = ++this.checkSequence;
        if (!isValidSlug(identifier)) {
            return;
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.runCheck(identifier, sequence);
        }, CHECK_DEBOUNCE_MS);
    }

    private async runCheck(slug: string, sequence: number): Promise<void> {
        let next: SlugCheckState;
        try {
            const check = await this.checkMenuSlug.execute(slug);
            next = check.available
                ? { kind: "available" }
                : { kind: "taken", takenByTitle: check.takenByTitle ?? slug };
        } catch (error) {
            next = {
                kind: "error",
                message: error instanceof Error ? error.message : String(error)
            };
        }
        if (sequence !== this.checkSequence) {
            return;
        }
        runInAction(() => {
            this.checkState = next;
        });
    }

    private async loadLanguages(): Promise<void> {
        if (!this.listLanguages) {
            return;
        }
        let languages;
        try {
            languages = await this.listLanguages.execute();
        } catch {
            return;
        }
        runInAction(() => {
            this.languageOptions = languages.map(language => ({
                code: language.code,
                label: language.name
            }));
        });
    }

    private clearTimer(): void {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private reset(): void {
        this.clearTimer();
        this.checkSequence++;
        this.title = "";
        this.identifier = "";
        this.identifierEdited = false;
        this.language = null;
        this.creating = false;
        this.error = null;
        this.checkState = { kind: "pending" };
    }
}

export const NewMenuPresenter = Abstraction.createImplementation({
    implementation: NewMenuPresenterImpl,
    dependencies: [
        CheckMenuSlugUseCase,
        CreateMenuUseCase,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
