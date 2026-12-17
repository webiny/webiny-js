import { PreviewDomain } from "./PreviewDomain.js";

interface PreviewDomainsParams {
    // The Frontend Domain setting, or `null` while it is still loading.
    setting: PreviewDomain | null;
    // The per-user override, or `null` when there is none.
    override: PreviewDomain | null;
}

/**
 * The two domains the preview can load from: the Frontend Domain setting and a per-user override.
 * The override wins over the setting.
 */
export class PreviewDomains {
    private constructor(
        readonly setting: PreviewDomain | null,
        readonly override: PreviewDomain | null
    ) {}

    static from(params: PreviewDomainsParams): PreviewDomains {
        return new PreviewDomains(params.setting, params.override);
    }

    // The override, or else the setting; `null` while the setting loads and there is no override.
    current(): PreviewDomain | null {
        return this.override ?? this.setting;
    }

    // The preview loads from somewhere other than the (loaded) Frontend Domain setting.
    isOverridden(): boolean {
        if (!this.override || !this.setting) {
            return false;
        }
        return !this.override.equals(this.setting);
    }

    // Overrides the setting with `domain`. A domain equal to the setting is no override.
    withOverride(domain: PreviewDomain): PreviewDomains {
        const override = this.setting && domain.equals(this.setting) ? null : domain;
        return new PreviewDomains(this.setting, override);
    }

    // Same setting and same override.
    equals(other: PreviewDomains): boolean {
        return (
            PreviewDomain.same(this.setting, other.setting) &&
            PreviewDomain.same(this.override, other.override)
        );
    }
}
