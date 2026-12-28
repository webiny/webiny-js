import { createAbstraction } from "@webiny/feature/admin";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";

export interface NewMenuLanguageSelectOption {
    label: string;
    value: string;
}

export interface NewMenuViewModel {
    open: boolean;
    title: string;
    identifier: string;
    identifierFeedback: IdentifierFeedbackVm;
    language: string | null;
    languageSelectValue: string;
    languageSelectOptions: NewMenuLanguageSelectOption[];
    creating: boolean;
    error: string | null;
    canSubmit: boolean;
}

export interface INewMenuPresenter {
    vm: NewMenuViewModel;
    open(): void;
    close(): void;
    setTitle(title: string): void;
    setIdentifier(identifier: string): void;
    selectLanguage(value: string): void;
    submit(): Promise<string | null>;
}

export const NewMenuPresenter = createAbstraction<INewMenuPresenter>(
    "NavigationMenus/NewMenuPresenter"
);

export namespace NewMenuPresenter {
    export type Interface = INewMenuPresenter;
    export type ViewModel = NewMenuViewModel;
}
