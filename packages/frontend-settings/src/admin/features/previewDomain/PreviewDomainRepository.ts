import { LocalStorage } from "@webiny/app/features/localStorage";
import { PreviewDomain } from "~/admin/domain/PreviewDomain.js";
import { PreviewDomains } from "~/admin/domain/PreviewDomains.js";
import { PreviewDomainRepository as RepositoryAbstraction } from "./abstractions.js";
import { CACHE_KEY, settingsCache } from "../settingsCache.js";

const CUSTOM_PREVIEW_DOMAIN = "custom_preview_domain";

/**
 * Reads the override from the `LocalStorage` service and the setting from the settings cache. Both
 * are MobX state, so this holds none of its own.
 */
class PreviewDomainRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private localStorage: LocalStorage.Interface) {}

    getDomains(): PreviewDomains {
        return PreviewDomains.from({
            setting: this.getSetting(),
            override: this.getOverride()
        });
    }

    setPreviewDomain(domain: PreviewDomain): void {
        const { override } = this.getDomains().withOverride(domain);
        if (!override) {
            this.localStorage.remove(CUSTOM_PREVIEW_DOMAIN);
            return;
        }
        this.localStorage.set(CUSTOM_PREVIEW_DOMAIN, override.toString());
    }

    unsetPreviewDomain(): void {
        this.localStorage.remove(CUSTOM_PREVIEW_DOMAIN);
    }

    private getSetting(): PreviewDomain | null {
        const cached = settingsCache.get(CACHE_KEY);
        if (!cached) {
            return null;
        }
        return cached.domain ? PreviewDomain.parse(cached.domain) : PreviewDomain.default();
    }

    private getOverride(): PreviewDomain | null {
        const stored = this.localStorage.get<string>(CUSTOM_PREVIEW_DOMAIN);
        return stored ? PreviewDomain.parse(stored) : null;
    }
}

export const PreviewDomainRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewDomainRepositoryImpl,
    dependencies: [LocalStorage]
});
