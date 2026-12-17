import { createAbstraction } from "@webiny/feature/admin";
import type { BaseError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";

export interface ActiveReviewWarningLine {
    text: string;
}

export interface ActiveReviewWarningViewModel {
    title: string;
    body: string;
    reviews: ActiveReviewWarningLine[];
    busy: boolean;
    error: string | null;
}

export interface ActiveReviewWarningInitParams {
    title: string;
    body: string;
    reviews: string[];
}

export interface IActiveReviewWarningPresenter {
    readonly vm: ActiveReviewWarningViewModel;
    init(params: ActiveReviewWarningInitParams): void;
    confirm(run: () => Promise<Result<unknown, BaseError<any>>>): Promise<boolean>;
    dismiss(): boolean;
    dispose(): void;
}

export const ActiveReviewWarningPresenter = createAbstraction<IActiveReviewWarningPresenter>(
    "Workflows/ActiveReviewWarningPresenter"
);

export namespace ActiveReviewWarningPresenter {
    export type Interface = IActiveReviewWarningPresenter;
    export type ViewModel = ActiveReviewWarningViewModel;
    export type InitParams = ActiveReviewWarningInitParams;
}
