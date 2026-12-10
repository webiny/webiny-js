import type { WbPage } from "~/domain/page/abstractions.js";

export interface PageToolSummaryDto {
    // The revision's id (`<entryId>#0001`), what getPage, publishPage and unpublishPage take.
    id: string;
    // The page's id, the same for all its revisions.
    entryId: string;
    title: string;
    path: string;
    status: string;
    version: number;
    folderId: string;
    createdOn: string;
    savedOn: string;
    // The revision that is live on the website, `null` when none is.
    live: { version: number } | null;
}

export interface PageToolDetailsDto extends PageToolSummaryDto {
    metadata: Record<string, any>;
    revisionDescription: string;
}

/**
 * A page as the page tools describe it to an agent: what identifies it and where it stands, never
 * its content (`elements`, `bindings`), which is far too large to hand to a model.
 */
export class PageToolSummary {
    private constructor(private readonly page: WbPage) {}

    static fromPage(page: WbPage): PageToolSummary {
        return new PageToolSummary(page);
    }

    toDto(): PageToolSummaryDto {
        const page = this.page;
        const live = page.live ? { version: page.live.version } : null;

        return {
            id: page.id,
            entryId: page.entryId,
            title: page.properties.title,
            path: page.properties.path,
            status: page.status,
            version: page.version,
            folderId: page.location.folderId,
            createdOn: page.createdOn,
            savedOn: page.savedOn,
            live
        };
    }

    // The summary plus what only a single page's read is worth returning.
    toDetailsDto(): PageToolDetailsDto {
        const summary = this.toDto();

        return {
            ...summary,
            metadata: this.page.metadata,
            revisionDescription: this.page.revisionDescription
        };
    }
}
