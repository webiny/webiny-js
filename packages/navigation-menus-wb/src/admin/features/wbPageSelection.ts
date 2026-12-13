import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

/** The page fields both `navigationMenusWb` page reads ask for. */
export const WB_PAGE_SELECTION = /* GraphQL */ `
    entryId
    rootEntryId
    title
    path
    language
    isDraft
    languageMismatch
`;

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

export const toWbPageOption = (page: WbNavigationPageDto): WbPageOption => {
    return {
        entryId: page.entryId,
        rootEntryId: page.rootEntryId,
        title: page.title,
        path: page.path ?? "",
        language: page.language,
        isDraft: page.isDraft,
        languageMismatch: page.languageMismatch
    };
};
