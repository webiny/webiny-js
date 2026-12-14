import { createAbstraction } from "@webiny/feature/admin";

export interface ISignInNotice {
    // Names the app when the API could say which one is asking.
    title: string;
    description: string;
    // Shown under the description when the app's name is only its own claim.
    note: string | null;
}

export interface ISignInNoticeViewModel {
    // `null` for a plain sign-in.
    notice: ISignInNotice | null;
}

/**
 * What the sign-in screen says when the person is signing in to answer an app's or a device's
 * request, so the IdP's ordinary login form doesn't look like a plain Admin sign-in.
 */
export interface ISignInNoticePresenter {
    readonly vm: ISignInNoticeViewModel;
    init(): Promise<void>;
}

export const SignInNoticePresenter = createAbstraction<ISignInNoticePresenter>(
    "OAuth/SignInNoticePresenter"
);

export namespace SignInNoticePresenter {
    export type Interface = ISignInNoticePresenter;
    export type ViewModel = ISignInNoticeViewModel;
}
