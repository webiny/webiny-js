import {
    FRONTEND_SETUP_DOCS_URL,
    PreviewDomain,
    type PreviewDomains
} from "@webiny/frontend-settings/exports/admin.js";

/**
 * Webiny's hosted Website Builder frontend, for users who have no frontend of their own running yet,
 * so they can still see their pages in the editor. It's used through the per-user preview domain
 * override, and this says what the editor can offer about it for the current domains.
 */
export class SampleFrontend {
    static readonly DOMAIN = PreviewDomain.parse("https://wb-demo.webiny.com");
    static readonly DOCS_URL = FRONTEND_SETUP_DOCS_URL;

    private constructor(private readonly domains: PreviewDomains) {}

    static from(domains: PreviewDomains): SampleFrontend {
        return new SampleFrontend(domains);
    }

    // The preview loads from the sample.
    get isActive(): boolean {
        return this.domains.current()?.equals(SampleFrontend.DOMAIN) ?? false;
    }

    // Offering the sample makes no sense when it's the domain the preview already loads from.
    get canLoad(): boolean {
        return !this.isActive;
    }

    /**
     * Disconnecting removes the override. When the Frontend Domain setting itself is the sample,
     * there's no override to remove, and the preview would stay on the sample.
     */
    get canDisconnect(): boolean {
        const settingIsSample = this.domains.setting?.equals(SampleFrontend.DOMAIN) ?? false;
        return this.isActive && !settingIsSample;
    }
}
