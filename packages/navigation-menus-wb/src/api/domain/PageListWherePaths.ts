import { PagePath } from "@webiny/api-website-builder/domain/page/PagePath.js";
import type { PageListWhere } from "./PageListQuery.js";
import { PageListQuerySchema } from "./PageListQuerySchema.js";

export interface PageListWherePathsRewrite {
    where: PageListWhere;
    language: string;
    /** Codes of the enabled languages. */
    codes: string[];
    /** Code of the default language. Mapping into it removes a leading language code. */
    defaultCode?: string;
}

/** The `path` and `path_startsWith` conditions of a page list `where`, including AND / OR. */
export class PageListWherePaths {
    /** True when `path` or `path_startsWith` is used anywhere in the where. */
    static has(where: PageListWhere): boolean {
        if (where.path !== undefined || where.path_startsWith !== undefined) {
            return true;
        }
        const children = [...(where.AND ?? []), ...(where.OR ?? [])];
        return children.some(child => PageListWherePaths.has(child));
    }

    /** The where with every path moved into the given language. */
    static rewrite(input: PageListWherePathsRewrite): PageListWhere {
        return PageListWherePaths.rewriteNode(input.where, input);
    }

    private static rewriteNode(
        current: PageListWhere,
        input: PageListWherePathsRewrite
    ): PageListWhere {
        const result: PageListWhere = { ...current };
        if (current.path !== undefined) {
            result.path = PageListWherePaths.rewriteValue(current.path, input);
        }
        if (current.path_startsWith !== undefined) {
            result.path_startsWith = PageListWherePaths.rewriteValue(
                current.path_startsWith,
                input
            );
        }
        if (current.AND) {
            result.AND = current.AND.map(child => PageListWherePaths.rewriteNode(child, input));
        }
        if (current.OR) {
            result.OR = current.OR.map(child => PageListWherePaths.rewriteNode(child, input));
        }
        return result;
    }

    private static rewriteValue(value: string, input: PageListWherePathsRewrite): string {
        const { language, codes, defaultCode } = input;
        if (!codes.includes(language)) {
            return value;
        }
        if (language === defaultCode) {
            // The default language has no prefix: remove a leading supported code.
            const segments = value.split("/").filter(Boolean);
            if (segments.length === 0 || !codes.includes(segments[0])) {
                return value;
            }
            const rest = segments.slice(1).join("/");
            if (!rest) {
                return "/";
            }
            return value.endsWith("/") ? `/${rest}/` : `/${rest}`;
        }
        const path = PagePath.create(value).setLanguageCode(language, codes).toString();
        /*
         * `setLanguageCode` drops the trailing slash when it replaces a code. The bare root has no
         * slash: the translated home page is `/<code>`.
         */
        let rewritten = path;
        if (value.length > 1 && value.endsWith("/") && !path.endsWith("/")) {
            rewritten = `${path}/`;
        }
        return rewritten.length > PageListQuerySchema.MAX_VALUE_LENGTH ? value : rewritten;
    }
}
