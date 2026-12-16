import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface CmsPublishedEntryDto {
    entryId: string;
    title: string | null;
}

export interface CmsEntryDto {
    entryId: string;
    title: string | null;
    published: CmsPublishedEntryDto | null;
}

export interface CmsEntriesEnvelope {
    data: (CmsEntryDto | null)[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

/** The entry fields both entry reads ask for, and how an answer becomes picker options. */
export class CmsEntrySelection {
    /**
     * `published` is a nullable object, so it needs a sub-selection; `entryId` is read as is,
     * never derived from the revision `id`.
     */
    static readonly FIELDS = /* GraphQL */ `
    entryId
    title
    published {
        entryId
        title
    }
`;

    static toOption(entry: CmsEntryDto): CmsEntryOption {
        const published = entry.published ?? null;
        return {
            entryId: entry.entryId,
            title: entry.title ?? "",
            published: published !== null,
            publishedTitle: published?.title || null
        };
    }

    /** The listed entries as options; empty list items are skipped. */
    static toOptions(entries: (CmsEntryDto | null)[]): CmsEntryOption[] {
        const options: CmsEntryOption[] = [];
        for (const entry of entries) {
            if (entry) {
                options.push(CmsEntrySelection.toOption(entry));
            }
        }
        return options;
    }
}
