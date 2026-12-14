import { Result } from "@webiny/feature/admin";
import { ConsentLink } from "~/admin/domain/ConsentLink.js";
import { PendingConsentLink } from "~/admin/domain/PendingConsentLink.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { SignInLinkPathRegistry } from "~/admin/features/signInLinks/abstractions.js";
import { KeepPendingConsentLinkUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PendingConsentLinkRepository } from "./abstractions.js";

class KeepPendingConsentLinkUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private location: BrowserLocationGateway.Interface,
        private repository: PendingConsentLinkRepository.Interface,
        private registry: SignInLinkPathRegistry.Interface
    ) {}

    async execute(): UseCaseAbstraction.Return {
        const paths = this.registry.list();
        const location = this.location.current();
        const link = ConsentLink.fromLocation(location, paths);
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
    dependencies: [BrowserLocationGateway, PendingConsentLinkRepository, SignInLinkPathRegistry]
});
