import { createFeature } from "@webiny/feature/admin";
import { GetPendingConsentLinkUseCase as GetAbstraction } from "./abstractions.js";
import { KeepPendingConsentLinkUseCase as KeepAbstraction } from "./abstractions.js";
import { RestorePendingConsentLinkUseCase as RestoreAbstraction } from "./abstractions.js";
import { GetPendingConsentLinkUseCase } from "./GetPendingConsentLinkUseCase.js";
import { KeepPendingConsentLinkUseCase } from "./KeepPendingConsentLinkUseCase.js";
import { PendingConsentLinkRepository } from "./PendingConsentLinkRepository.js";
import { RestorePendingConsentLinkUseCase } from "./RestorePendingConsentLinkUseCase.js";
import { SessionStoragePendingConsentLinkGateway } from "./SessionStoragePendingConsentLinkGateway.js";

/**
 * Keeps a consent link across the sign-in, for every IdP, without touching their packages.
 * Needs `BrowserLocationFeature`.
 */
export const PendingConsentLinkFeature = createFeature({
    name: "OAuth/PendingConsentLink",
    register(container) {
        container.register(GetPendingConsentLinkUseCase);
        container.register(KeepPendingConsentLinkUseCase);
        container.register(RestorePendingConsentLinkUseCase);
        container.register(PendingConsentLinkRepository).inSingletonScope();
        container.register(SessionStoragePendingConsentLinkGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            get: container.resolve(GetAbstraction),
            keep: container.resolve(KeepAbstraction),
            restore: container.resolve(RestoreAbstraction)
        };
    }
});
