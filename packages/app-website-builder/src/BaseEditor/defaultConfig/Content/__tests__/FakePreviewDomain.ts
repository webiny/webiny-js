import { useSyncExternalStore } from "react";
import { action, makeObservable, observable, reaction } from "mobx";
import type { PreviewDomainRepository } from "@webiny/frontend-settings/exports/admin.js";
import { PreviewDomain } from "@webiny/frontend-settings/admin/domain/PreviewDomain.js";
import { PreviewDomains } from "@webiny/frontend-settings/admin/domain/PreviewDomains.js";

/**
 * Stands in for the preview domain: the Frontend Domain setting plus a per-user override, in
 * memory. It is the `PreviewDomainRepository` presenters read, and `use()` stands in for
 * `usePreviewDomain`, re-rendering when the override changes, as the real hook does.
 */
export class FakePreviewDomain implements PreviewDomainRepository.Interface {
    private readonly setting: PreviewDomain | null;
    private customDomain: PreviewDomain | null = null;

    constructor(settingsDomain: string | null) {
        this.setting = settingsDomain === null ? null : PreviewDomain.parse(settingsDomain);
        makeObservable<FakePreviewDomain, "customDomain">(this, {
            customDomain: observable,
            setPreviewDomain: action,
            unsetPreviewDomain: action
        });
    }

    get previewDomain(): string {
        return this.getDomains().current()?.toString() ?? "";
    }

    get settingsDomain(): string | null {
        return this.setting?.toString() ?? null;
    }

    get override(): string | null {
        return this.customDomain?.toString() ?? null;
    }

    getDomains(): PreviewDomains {
        return PreviewDomains.from({ setting: this.setting, override: this.customDomain });
    }

    // Takes a raw domain too, so tests can set one as a user would type it.
    setPreviewDomain(domain: PreviewDomain | string): void {
        const parsed = typeof domain === "string" ? PreviewDomain.parse(domain) : domain;
        this.customDomain = this.getDomains().withOverride(parsed).override;
    }

    unsetPreviewDomain(): void {
        this.customDomain = null;
    }

    readonly use = () => {
        useSyncExternalStore(this.subscribe, () => this.previewDomain);

        return {
            previewDomain: this.previewDomain,
            settingsDomain: this.settingsDomain,
            setPreviewDomain: (domain: string) => this.setPreviewDomain(domain),
            unsetPreviewDomain: () => this.unsetPreviewDomain()
        };
    };

    private readonly subscribe = (listener: () => void): (() => void) => {
        return reaction(() => this.previewDomain, listener);
    };
}
