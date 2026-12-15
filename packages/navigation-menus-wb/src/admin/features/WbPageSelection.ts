import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

export interface WbNavigationPageDto {
    entryId: string;
    rootEntryId: string;
    title: string;
    path: string | null;
    language: string | null;
    isDraft: boolean;
    languageMismatch: boolean;
}

export interface WbNavigationPagesEnvelope {
    data: WbNavigationPageDto[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

export interface WbSearchPagesQuery {
    searchPages: WbNavigationPagesEnvelope;
}

export interface WbSearchPagesResponse {
    navigationMenusWb: WbSearchPagesQuery;
}

export interface WbGetPagesByEntryIdsQuery {
    getPagesByEntryIds: WbNavigationPagesEnvelope;
}

export interface WbGetPagesByEntryIdsResponse {
    navigationMenusWb: WbGetPagesByEntryIdsQuery;
}

/** The page fields both `navigationMenusWb` page reads ask for, and how a page becomes an option. */
export class WbPageSelection {
    static readonly FIELDS = /* GraphQL */ `
    entryId
    rootEntryId
    title
    path
    language
    isDraft
    languageMismatch
`;

    static toOption(page: WbNavigationPageDto): WbPageOption {
        return {
            entryId: page.entryId,
            rootEntryId: page.rootEntryId,
            title: page.title,
            path: page.path ?? "",
            language: page.language,
            isDraft: page.isDraft,
            languageMismatch: page.languageMismatch
        };
    }
}
