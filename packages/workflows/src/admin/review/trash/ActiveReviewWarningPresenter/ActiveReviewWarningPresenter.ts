import { makeAutoObservable } from "mobx";
import type { BaseError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import { ActiveReviewWarningPresenter as Abstraction } from "./abstractions.js";
import type { ActiveReviewWarningInitParams } from "./abstractions.js";
import type { ActiveReviewWarningViewModel } from "./abstractions.js";
import { classifyReviewActionError } from "~/admin/review/presentation/actionDialog/classifyReviewActionError.js";
import { getActionErrorMessage } from "~/admin/review/presentation/actionDialog/getActionErrorMessage.js";

class ActiveReviewWarningPresenterImpl implements Abstraction.Interface {
    private title = "";
    private body = "";
    private reviews: string[] = [];
    private busy = false;
    private error: string | null = null;

    constructor() {
        makeAutoObservable(this);
    }

    get vm(): ActiveReviewWarningViewModel {
        const reviews = this.reviews.map(text => ({ text }));

        return {
            title: this.title,
            body: this.body,
            reviews,
            busy: this.busy,
            error: this.error
        };
    }

    init(params: ActiveReviewWarningInitParams): void {
        this.title = params.title;
        this.body = params.body;
        this.reviews = params.reviews;
        this.busy = false;
        this.error = null;
    }

    async confirm(run: () => Promise<Result<unknown, BaseError<any>>>): Promise<boolean> {
        if (this.busy) {
            return false;
        }

        this.startConfirm();

        const result = await run();
        if (result.isFail()) {
            this.failConfirm(result.error);
            return false;
        }

        this.finishConfirm();
        return true;
    }

    dismiss(): boolean {
        return !this.busy;
    }

    dispose(): void {
        this.title = "";
        this.body = "";
        this.reviews = [];
        this.busy = false;
        this.error = null;
    }

    private startConfirm(): void {
        this.busy = true;
        this.error = null;
    }

    private finishConfirm(): void {
        this.busy = false;
    }

    private failConfirm(error: BaseError<any>): void {
        const errorKind = classifyReviewActionError(error);
        this.busy = false;
        this.error = getActionErrorMessage(errorKind, error);
    }
}

export const ActiveReviewWarningPresenter = Abstraction.createImplementation({
    implementation: ActiveReviewWarningPresenterImpl,
    dependencies: []
});
