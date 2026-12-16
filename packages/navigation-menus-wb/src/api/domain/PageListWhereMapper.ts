import type { PageListWhere } from "./PageListQuery.js";

export interface PageListPropertiesCondition {
    path?: string;
    path_startsWith?: string;
    title?: string;
    title_contains?: string;
    language?: string;
}

export interface PageListFolderCondition {
    folderId: string;
}

/**
 * A page list `where` in the shape the CMS where mapper takes: model fields (`properties`) at
 * the root, the folder as `wbyAco_location`. `CmsWhereMapper` nests the model fields under
 * `values`.
 */
export interface PageListCmsWhere {
    properties?: PageListPropertiesCondition;
    wbyAco_location?: PageListFolderCondition;
    AND?: PageListCmsWhere[];
    OR?: PageListCmsWhere[];
}

/** Maps a page list `where`, and the language asked for, onto the CMS where mapper's input. */
export class PageListWhereMapper {
    static map(where?: PageListWhere, language?: string): PageListCmsWhere {
        const out = PageListWhereMapper.mapNode(where ?? {});
        if (language) {
            out.AND = [...(out.AND ?? []), { properties: { language } }];
        }
        return out;
    }

    private static mapNode(node: PageListWhere): PageListCmsWhere {
        const out: PageListCmsWhere = {};
        // `properties` is searchable JSON: one key per condition, combined with `AND`.
        const and: PageListCmsWhere[] = [];

        if (node.path !== undefined) {
            and.push({ properties: { path: node.path } });
        }
        if (node.path_startsWith !== undefined) {
            and.push({ properties: { path_startsWith: node.path_startsWith } });
        }
        if (node.title !== undefined) {
            and.push({ properties: { title: node.title } });
        }
        if (node.title_contains !== undefined) {
            and.push({ properties: { title_contains: node.title_contains } });
        }
        for (const child of node.AND ?? []) {
            and.push(PageListWhereMapper.mapNode(child));
        }
        if (and.length > 0) {
            out.AND = and;
        }
        if (node.OR) {
            out.OR = node.OR.map(child => PageListWhereMapper.mapNode(child));
        }
        /*
         * The CMS renames only a top-level `location`, so the folder is written as `wbyAco_location`
         * at every level.
         */
        if (node.folderId !== undefined) {
            out.wbyAco_location = { folderId: node.folderId };
        }

        return out;
    }
}
