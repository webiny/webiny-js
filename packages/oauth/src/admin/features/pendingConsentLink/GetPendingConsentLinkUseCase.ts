import { Result } from "@webiny/feature/admin";
import { ConsentLink } from "~/admin/domain/ConsentLink.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { GetPendingConsentLinkUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PendingConsentLinkRepository } from "./abstractions.js";

class GetPendingConsentLinkUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private location: BrowserLocationGateway.Interface,
        private repository: PendingConsentLinkRepository.Interface
    ) {}

    async execute(): UseCaseAbstraction.Return {
        // Checked first, so it doesn't matter whether the link was kept yet.
        const here = ConsentLink.fromLocation(this.location.current());
        if (here) {
            return Result.ok(here);
        }

        const loaded = this.repository.load(Date.now());
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }
        return Result.ok(loaded.value.link);
    }
}

export const GetPendingConsentLinkUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPendingConsentLinkUseCaseImpl,
    dependencies: [BrowserLocationGateway, PendingConsentLinkRepository]
});
