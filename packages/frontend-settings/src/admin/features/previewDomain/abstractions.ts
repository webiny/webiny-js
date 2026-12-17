import { createAbstraction } from "@webiny/feature/admin";
import type { PreviewDomain } from "~/admin/domain/PreviewDomain.js";
import type { PreviewDomains } from "~/admin/domain/PreviewDomains.js";

/**
 * The domain the preview loads pages and entries from: a per-user override (in local storage)
 * wins over the Frontend Domain setting. Everything here reads MobX state already in memory, so
 * whoever reads it inside a reaction or a reactive component follows its changes.
 */
export interface IPreviewDomainRepository {
    // The Frontend Domain setting and the per-user override, as they are now.
    getDomains(): PreviewDomains;
    // Overrides the setting; setting it to the Frontend Domain itself removes the override.
    setPreviewDomain(domain: PreviewDomain): void;
    // Removes the override, so the preview goes back to the Frontend Domain setting.
    unsetPreviewDomain(): void;
}

export const PreviewDomainRepository = createAbstraction<IPreviewDomainRepository>(
    "FrontendSettings/PreviewDomainRepository"
);

export namespace PreviewDomainRepository {
    export type Interface = IPreviewDomainRepository;
}
