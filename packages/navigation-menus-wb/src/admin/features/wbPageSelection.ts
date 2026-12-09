import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";

/**
 * The page fields both page reads ask for. `live` is a nullable object, so it needs a sub-selection;
 * `entryId` is read as is, never derived from the revision `id`.
 */
export const WB_PAGE_SELECTION = /* GraphQL */ `
    entryId
    live {
        version
    }
    properties
`;

export interface WbPageLiveDto {
    version: number;
}

export interface WbPageDto {
    entryId: string;
    live: WbPageLiveDto | null;
    properties: Record<string, unknown> | null;
}

export interface WbPagesListEnvelope {
    data: (WbPageDto | null)[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

export interface WbPagesListQuery {
    listPages: WbPagesListEnvelope;
}

export interface WbPagesListResponse {
    websiteBuilder: WbPagesListQuery;
}

const stringOf = (value: unknown): string | null => {
    return typeof value === "string" && value !== "" ? value : null;
};

export const toWbPageOption = (page: WbPageDto): WbPageOption => {
    const properties = page.properties ?? {};
    return {
        entryId: page.entryId,
        rootEntryId: stringOf(properties.sourcePage) ?? page.entryId,
        title: stringOf(properties.title) ?? "",
        path: stringOf(properties.path) ?? "",
        language: stringOf(properties.language),
        live: page.live !== null && page.live !== undefined
    };
};

/** The listed pages as options; empty list items are skipped. */
export const toWbPageOptions = (pages: (WbPageDto | null)[]): WbPageOption[] => {
    const options: WbPageOption[] = [];
    for (const page of pages) {
        if (page) {
            options.push(toWbPageOption(page));
        }
    }
    return options;
};
