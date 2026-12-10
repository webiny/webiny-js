import { createAbstraction } from "@webiny/feature/admin";

export interface ISampleFrontendVm {
    // The preview loads from the sample.
    isActive: boolean;
    // Loading the sample is on offer: it isn't the domain the preview already loads from.
    canLoad: boolean;
    // Disconnecting is on offer: the sample is an override, so removing it changes the domain.
    canDisconnect: boolean;
    // Where to read how to set up a frontend of your own.
    docsUrl: string;
    // How strongly to offer the setup docs: second to loading the sample while that's on offer.
    docsVariant: "primary" | "secondary";
}

/**
 * What the editor offers about Webiny's hosted sample frontend for the current preview domain.
 * Loading and disconnecting change the preview domain; the preview refreshes itself on that.
 */
export interface ISampleFrontendPresenter {
    readonly vm: ISampleFrontendVm;
    // Points the preview at the sample.
    load(): void;
    // Removes the sample override, so the preview goes back to the Frontend Domain setting.
    disconnect(): void;
}

export const SampleFrontendPresenter = createAbstraction<ISampleFrontendPresenter>(
    "WebsiteBuilder/Editor/SampleFrontendPresenter"
);

export namespace SampleFrontendPresenter {
    export type Interface = ISampleFrontendPresenter;
    export type ViewModel = ISampleFrontendVm;
}
