import { createAbstraction } from "@webiny/feature/admin";
import type { IConsentPresenter } from "~/admin/presentation/consent/abstractions.js";
import type { IConsentPresenterViewModel } from "~/admin/presentation/consent/abstractions.js";
import type { IConsentViewModel } from "~/admin/presentation/consent/abstractions.js";

export type AuthorizeStatus = "loading" | "consent" | "error" | "leaving";

export interface IAuthorizeViewModel extends IConsentPresenterViewModel {
    status: AuthorizeStatus;
    // Set while `status` is "consent".
    consent: IConsentViewModel | null;
    // Set while `status` is "error", or after Allow or Deny failed.
    error: string | null;
    // Set while `status` is "leaving": the browser is on its way back to the client.
    leavingMessage: string | null;
}

export interface IAuthorizePresenter extends IConsentPresenter {
    readonly vm: IAuthorizeViewModel;
    // Loads the request the API's `/oauth/authorize` redirected here with.
    init(requestId: string | undefined): Promise<void>;
    dispose(): void;
}

export const AuthorizePresenter = createAbstraction<IAuthorizePresenter>(
    "OAuth/AuthorizePresenter"
);

export namespace AuthorizePresenter {
    export type Interface = IAuthorizePresenter;
    export type ViewModel = IAuthorizeViewModel;
}
