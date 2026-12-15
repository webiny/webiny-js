import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions/index.js";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { IdentifierCheck } from "../IdentifierCheck/IdentifierCheck.js";
import { IdentifierFeedback } from "../IdentifierCheck/IdentifierFeedback.js";
import { NewMenuPresenter as Abstraction } from "./abstractions.js";
import type { NewMenuLanguageSelectOption } from "./abstractions.js";
import type { NewMenuViewModel } from "./abstractions.js";

const ANY_LANGUAGE = "Any language";
/** Radix Select has no empty item value, so "Any language" travels as this marker. */
const ANY_LANGUAGE_VALUE = "__any__";
const CHECK_FAILED_NOTE =
    "Couldn't check this identifier. You can still create the menu; it's checked again when you do.";

class NewMenuPresenterImpl implements Abstraction.Interface {
    private isOpen = false;
    private title = "";
    private language: string | null = null;
    private languageOptions: MenuLanguageOption[] = [];
    private creating = false;
    private error: string | null = null;
    private readonly identifierCheck: IdentifierCheck;

    constructor(
        private readonly checkMenuSlug: CheckMenuSlugUseCase.Interface,
        private readonly createMenu: CreateMenuUseCase.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        this.identifierCheck = new IdentifierCheck(checkMenuSlug);
        makeAutoObservable<
            NewMenuPresenterImpl,
            "checkMenuSlug" | "createMenu" | "listLanguages" | "identifierCheck"
        >(this, {
            vm: computed,
            checkMenuSlug: false,
            createMenu: false,
            listLanguages: false,
            identifierCheck: false
        });
    }

    get vm(): NewMenuViewModel {
        const identifierCheck = this.identifierCheck;
        // A failed check doesn't block Create: the server checks the identifier again.
        const identifierUsable =
            identifierCheck.available || identifierCheck.state.kind === "error";
        const feedback = IdentifierFeedback.from(identifierCheck.state, CHECK_FAILED_NOTE);
        return {
            open: this.isOpen,
            title: this.title,
            identifier: identifierCheck.value,
            identifierEdited: identifierCheck.edited,
            identifierState: identifierCheck.state,
            identifierFeedback: feedback.toVm(),
            language: this.language,
            languageOptions: this.languageOptions,
            languageSelectValue: this.language ?? ANY_LANGUAGE_VALUE,
            languageSelectOptions: this.languageSelectOptions,
            creating: this.creating,
            error: this.error,
            canSubmit: identifierUsable && this.title.trim().length > 0 && !this.creating
        };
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
        this.identifierCheck.followTitle(title);
    }

    setIdentifier(identifier: string): void {
        this.identifierCheck.set(identifier);
    }

    setLanguage(language: string | null): void {
        this.language = language;
    }

    selectLanguage(value: string): void {
        if (value === ANY_LANGUAGE_VALUE) {
            this.language = null;
            return;
        }
        this.language = value;
    }

    private get languageSelectOptions(): NewMenuLanguageSelectOption[] {
        const languages = this.languageOptions.map(option => {
            const label = LanguageOptionText.from(option.code, option.label);
            return { label: label.toString(), value: option.code };
        });
        return [{ label: ANY_LANGUAGE, value: ANY_LANGUAGE_VALUE }, ...languages];
    }

    async submit(): Promise<string | null> {
        if (!this.vm.canSubmit) {
            return null;
        }
        const slug = this.identifierCheck.value;
        this.creating = true;
        this.error = null;

        const result = await this.createMenu.execute({
            title: this.title.trim(),
            slug,
            language: this.language
        });
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                this.creating = false;
                if (error.is("NavigationMenus/MenuGroup/SlugTaken")) {
                    this.identifierCheck.recheck();
                    return;
                }
                this.error = error.message;
            });
            return null;
        }
        runInAction(() => {
            this.creating = false;
            this.close();
        });
        return result.value;
    }

    private async loadLanguages(): Promise<void> {
        if (!this.listLanguages) {
            return;
        }
        const result = await this.listLanguages.execute();
        // A failed read leaves the options empty: the language select shows none.
        if (result.isFail()) {
            return;
        }
        const languages = result.value;
        runInAction(() => {
            this.languageOptions = languages.map(language => ({
                code: language.code,
                label: language.name
            }));
        });
    }

    private reset(): void {
        this.identifierCheck.reset("", null, null);
        this.title = "";
        this.language = null;
        this.creating = false;
        this.error = null;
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
