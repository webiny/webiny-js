import { makeAutoObservable } from "mobx";
import { PreviewDomainRepository } from "@webiny/frontend-settings/exports/admin.js";
import { SampleFrontend } from "~/domain/SampleFrontend/SampleFrontend.js";
import { SampleFrontendPresenter as PresenterAbstraction } from "./abstractions.js";

class SampleFrontendPresenterImpl implements PresenterAbstraction.Interface {
    constructor(private repository: PreviewDomainRepository.Interface) {
        makeAutoObservable<SampleFrontendPresenterImpl, "repository">(this, {
            repository: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        const sample = SampleFrontend.from(this.repository.getDomains());

        return {
            isActive: sample.isActive,
            canLoad: sample.canLoad,
            canDisconnect: sample.canDisconnect,
            docsUrl: SampleFrontend.DOCS_URL,
            docsVariant: sample.canLoad ? "secondary" : "primary"
        };
    }

    load(): void {
        this.repository.setPreviewDomain(SampleFrontend.DOMAIN);
    }

    disconnect(): void {
        this.repository.unsetPreviewDomain();
    }
}

export const SampleFrontendPresenterRegistration = PresenterAbstraction.createImplementation({
    implementation: SampleFrontendPresenterImpl,
    dependencies: [PreviewDomainRepository]
});
