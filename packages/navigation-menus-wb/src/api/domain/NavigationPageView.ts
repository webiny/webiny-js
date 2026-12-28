import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { RootPageId } from "./RootPageId.js";
import type { WbNavigationPage } from "./WbNavigationPage.js";

export interface NavigationPageViewParams {
    latest: WbPage;
    published: CmsEntry | null;
    language: string | null;
}

export interface NavigationPageViewListParams {
    latest: WbPage[];
    published: CmsEntry[];
    language: string | null;
}

export class NavigationPageView {
    private constructor(private readonly params: NavigationPageViewParams) {}

    public static from(params: NavigationPageViewParams): NavigationPageView {
        return new NavigationPageView(params);
    }

    public static list(params: NavigationPageViewListParams): WbNavigationPage[] {
        const published = new Map<string, CmsEntry>();
        for (const entry of params.published) {
            published.set(entry.entryId, entry);
        }
        return params.latest.map(latest => {
            const publishedEntry = published.get(latest.entryId) ?? null;
            const view = NavigationPageView.from({
                latest,
                published: publishedEntry,
                language: params.language
            });
            return view.toPage();
        });
    }

    public toPage(): WbNavigationPage {
        const { latest, published, language } = this.params;
        const latestProperties = latest.properties ?? {};
        const shown = published?.values.properties ?? latestProperties;
        const pageLanguage = NavigationPageView.text(latestProperties.language);
        const rootPageId = RootPageId.from(latest.entryId, latestProperties.sourcePage);

        return {
            entryId: latest.entryId,
            rootEntryId: rootPageId.toString(),
            title: NavigationPageView.text(shown.title) ?? "",
            path: NavigationPageView.text(shown.path),
            language: pageLanguage,
            isDraft: published === null,
            languageMismatch: language !== null && pageLanguage !== language
        };
    }

    private static text(value: unknown): string | null {
        return typeof value === "string" && value !== "" ? value : null;
    }
}
