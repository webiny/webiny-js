import { makeAutoObservable, runInAction } from "mobx";
import type { ConsentClient } from "~/admin/domain/ConsentClient.js";
import type { SignInLinkNoticeDto } from "~/admin/domain/types.js";
import { GetAuthorizationRequestClientUseCase } from "~/admin/features/authorizationRequests/abstractions.js";
import { GetPendingConsentLinkUseCase } from "~/admin/features/pendingConsentLink/abstractions.js";
import { SignInNoticePresenter as Abstraction } from "./abstractions.js";

class SignInNoticePresenterImpl implements Abstraction.Interface {
    // The kept page's own notice; `null` for a plain sign-in.
    private pageNotice: SignInLinkNoticeDto | null = null;
    private client: ConsentClient | null = null;
    // Only the latest `init()` may set the notice: an earlier one's answer can arrive later.
    private initCount = 0;

    constructor(
        private getPendingLink: GetPendingConsentLinkUseCase.Interface,
        private getRequestClient: GetAuthorizationRequestClientUseCase.Interface
    ) {
        makeAutoObservable(this);
    }

    get vm(): Abstraction.ViewModel {
        if (!this.pageNotice) {
            return { notice: null };
        }

        // Until the API names the app, for device logins, whose short code the API won't look up
        // for someone signed out, and for pages other packages keep.
        if (!this.client) {
            return {
                notice: {
                    title: this.pageNotice.title,
                    description: this.pageNotice.description,
                    note: null
                }
            };
        }

        return {
            notice: {
                title: `${this.client.name} wants access to your Webiny account`,
                description: this.pageNotice.description,
                // Anyone can register an app under any name, so say so before the person signs in.
                note: this.client.isNameVerified ? null : this.client.describe()
            }
        };
    }

    async init(): Promise<void> {
        const current = ++this.initCount;

        const link = await this.getPendingLink.execute();
        if (current !== this.initCount) {
            return;
        }
        runInAction(() => {
            // No link, or session storage unreadable: a plain sign-in screen.
            this.pageNotice = link.isOk() ? link.value.notice : null;
            this.client = null;
        });

        const requestId = link.isOk() ? link.value.authorizationRequestId() : null;
        if (!requestId) {
            return;
        }

        const client = await this.getRequestClient.execute(requestId);
        if (current !== this.initCount || client.isFail()) {
            // An expired request, or the API out of reach: the notice stays generic.
            return;
        }
        runInAction(() => {
            this.client = client.value;
        });
    }
}

export const SignInNoticePresenter = Abstraction.createImplementation({
    implementation: SignInNoticePresenterImpl,
    dependencies: [GetPendingConsentLinkUseCase, GetAuthorizationRequestClientUseCase]
});
