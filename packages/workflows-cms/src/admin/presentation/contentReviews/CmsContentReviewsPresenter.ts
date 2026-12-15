import { makeAutoObservable } from "mobx";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsContentReviewsPresenter as Abstraction } from "./abstractions.js";
import type { CmsContentTypeOption } from "./abstractions.js";
import type { ContentType } from "./abstractions.js";
import type { ListedModel } from "./abstractions.js";
import { ContentTypes } from "~/admin/presentation/contentReviews/ContentTypes.js";

type PrivateMembers = "listModels" | "notifications" | "identityContext" | "pending";

class CmsContentReviewsPresenterImpl implements Abstraction.Interface {
    private _loading = true;
    private _contentTypes: ContentType[] = [];
    // The signed-in user the model list was loaded for; a failed list leaves it empty to retry.
    private loadedFor: string | null = null;
    private pendingFor: string | null = null;
    private pending: Promise<void> | null = null;

    constructor(
        private listModels: ListModelsUseCase.Interface,
        private notifications: Notifications.Interface,
        private identityContext: IdentityContext.Interface
    ) {
        makeAutoObservable<CmsContentReviewsPresenterImpl, PrivateMembers>(this, {
            listModels: false,
            notifications: false,
            identityContext: false,
            pending: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const namespaces = this._contentTypes.map(contentType => {
            return CmsNamespace.fromModelId(contentType.modelId).toString();
        });
        const options: CmsContentTypeOption[] = this._contentTypes.map(contentType => {
            return {
                label: contentType.name,
                value: contentType.modelId,
                app: "cms",
                icon: "devices_other"
            };
        });

        return { loading: this._loading, namespaces, options };
    }

    // Called by the Content Reviews page when it opens; loads the model list once per signed-in user.
    init(): Promise<void> {
        return this.loadFor(this.signedInUserId());
    }

    private signedInUserId(): string | null {
        const identity = this.identityContext.getIdentity();
        if (!identity.isAuthenticated) {
            return null;
        }
        return identity.id;
    }

    private loadFor(userId: string | null): Promise<void> {
        // No one is signed in yet: the API would refuse the list.
        if (userId === null) {
            return Promise.resolve();
        }
        if (this.loadedFor === userId) {
            return Promise.resolve();
        }
        // StrictMode runs effects twice; one list is in flight per user.
        if (this.pending && this.pendingFor === userId) {
            return this.pending;
        }
        this.pendingFor = userId;
        this.pending = this.load(userId);
        return this.pending;
    }

    private async load(userId: string): Promise<void> {
        const result = await this.listModels.execute();
        if (result.isFail()) {
            this.applyFailure(userId, result.error);
            return;
        }
        this.applyModels(userId, result.value);
    }

    private applyModels(userId: string, models: ListedModel[]): void {
        // A newer user's list owns the state now.
        if (this.pendingFor !== userId) {
            return;
        }
        this.pending = null;
        this.pendingFor = null;
        this.loadedFor = userId;
        this._contentTypes = ContentTypes.fromModels(models);
        this._loading = false;
    }

    private applyFailure(userId: string, error: unknown): void {
        if (this.pendingFor !== userId) {
            return;
        }
        this.pending = null;
        this.pendingFor = null;
        this._contentTypes = [];
        this._loading = false;
        console.error("[CmsContentReviewsPresenter] Could not load the content types.", error);
        // Without the model list the list has no namespaces to follow: say so once per attempt.
        this.notifications.error({
            title: "Could not load the content models",
            description: "Content Reviews will not update live. Reload the page to try again."
        });
    }
}

export const CmsContentReviewsPresenter = Abstraction.createImplementation({
    implementation: CmsContentReviewsPresenterImpl,
    dependencies: [ListModelsUseCase, Notifications, IdentityContext]
});
