import { Result } from "@webiny/feature/admin";
import { RouterGateway } from "@webiny/app/features/router/abstractions.js";
import { BrowserLocationGateway } from "~/admin/features/browser/abstractions.js";
import { RestorePendingConsentLinkUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PendingConsentLinkRepository } from "./abstractions.js";

class RestorePendingConsentLinkUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private location: BrowserLocationGateway.Interface,
        private repository: PendingConsentLinkRepository.Interface,
        private router: RouterGateway.Interface
    ) {}

    async execute(): UseCaseAbstraction.Return {
        const loaded = this.repository.load(Date.now());
        if (loaded.isFail()) {
            if (loaded.error.is("OAuth/PendingConsentLink/NotFound")) {
                // Nothing kept, or it expired: a plain sign-in.
                return this.repository.remove();
            }
            return Result.fail(loaded.error);
        }

        // Opened once: a later sign-in in this tab lands where it normally does.
        const removed = this.repository.remove();
        if (removed.isFail()) {
            return removed;
        }

        const { link } = loaded.value;
        if (!link.isAt(this.location.current())) {
            // Replaces the IdP's landing page in the history, so Back doesn't return to it.
            this.router.replaceState(link.toString());
        }
        return Result.ok();
    }
}

export const RestorePendingConsentLinkUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestorePendingConsentLinkUseCaseImpl,
    dependencies: [BrowserLocationGateway, PendingConsentLinkRepository, RouterGateway]
});
