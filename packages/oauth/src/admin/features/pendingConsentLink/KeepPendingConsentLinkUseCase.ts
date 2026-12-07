import { Result } from "@webiny/feature/admin";
import { ConsentLink } from "~/admin/domain/ConsentLink.js";
import { PendingConsentLink } from "~/admin/domain/PendingConsentLink.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { KeepPendingConsentLinkUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PendingConsentLinkRepository } from "./abstractions.js";

class KeepPendingConsentLinkUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private location: BrowserLocationGateway.Interface,
        private repository: PendingConsentLinkRepository.Interface
    ) {}

    async execute(): UseCaseAbstraction.Return {
        const link = ConsentLink.fromLocation(this.location.current());
        if (!link) {
            // Most likely an IdP's redirect back to Admin: what was kept is still needed.
            return Result.ok();
        }

        const pending = PendingConsentLink.keep(link, Date.now());
        return this.repository.save(pending);
    }
}

export const KeepPendingConsentLinkUseCase = UseCaseAbstraction.createImplementation({
    implementation: KeepPendingConsentLinkUseCaseImpl,
    dependencies: [BrowserLocationGateway, PendingConsentLinkRepository]
});
