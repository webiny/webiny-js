import { PagePath } from "@webiny/api-website-builder/domain/page/PagePath.js";
import type { PageListWhere } from "./PageListQuery.js";
import { WB_PAGE_LIST_MAX_VALUE_LENGTH } from "./PageListMaxValueLength.js";

export interface RewritePageListWherePathsInput {
    where: PageListWhere;
    language: string;
    /** Codes of the enabled languages. */
    codes: string[];
    /** Code of the default language. Mapping into it removes a leading language code. */
    defaultCode?: string;
}

export const rewritePageListWherePaths = ({
    where,
    language,
    codes,
    defaultCode
}: RewritePageListWherePathsInput): PageListWhere => {
    const rewriteValue = (value: string): string => {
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
        const rewritten =
            value.length > 1 && value.endsWith("/") && !path.endsWith("/") ? `${path}/` : path;
        return rewritten.length > WB_PAGE_LIST_MAX_VALUE_LENGTH ? value : rewritten;
    };

    const rewrite = (current: PageListWhere): PageListWhere => {
        const result: PageListWhere = { ...current };
        if (current.path !== undefined) {
            result.path = rewriteValue(current.path);
        }
        if (current.path_startsWith !== undefined) {
            result.path_startsWith = rewriteValue(current.path_startsWith);
        }
        if (current.AND) {
            result.AND = current.AND.map(rewrite);
        }
        if (current.OR) {
            result.OR = current.OR.map(rewrite);
        }
        return result;
    };

    return rewrite(where);
};
