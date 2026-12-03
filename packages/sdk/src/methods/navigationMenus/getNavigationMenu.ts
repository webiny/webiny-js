import { Result } from "../../Result.js";
import { ApiError } from "../../errors.js";
import { createMethod } from "../../utils/createMethod.js";
import { executeGraphQL } from "../executeGraphQL.js";
import { getNavigationMenuSchema } from "./schemas.js";
import type {
    NavigationMenu,
    NavigationMenuFlat,
    NavigationMenuFlatNode,
    NavigationMenuNode
} from "./types.js";

export interface GetNavigationMenuParams {
    slug: string;
    language?: string;
    /** Extension fields to select on every node, e.g. ["icon"]. */
    extensionFields?: string[];
}

const nest = (flat: NavigationMenuFlatNode[]): NavigationMenuNode[] => {
    const byId = new Map<string, NavigationMenuNode>();
    for (const { parentId: _parentId, ...rest } of flat) {
        byId.set(rest.id, { ...rest, children: [] });
    }
    const roots: NavigationMenuNode[] = [];
    for (const { id, parentId } of flat) {
        const node = byId.get(id)!;
        const parent = parentId === null ? undefined : byId.get(parentId);
        (parent ? parent.children : roots).push(node);
    }
    return roots;
};

export const getNavigationMenu = createMethod(
    getNavigationMenuSchema,
    async (config, fetchFn, params) => {
        const { slug, language, extensionFields } = params as GetNavigationMenuParams;
        const extensions = extensionFields?.length
            ? `extensions { ${extensionFields.join(" ")} }`
            : "";
        const query = `
            query NavigationMenusGet($slug: String!, $language: String) {
                navigationMenus {
                    getNavigationMenu(slug: $slug, language: $language) {
                        data {
                            slug
                            language
                            nodes {
                                id
                                parentId
                                type
                                title
                                url
                                path
                                openIn
                                generated
                                ${extensions}
                            }
                        }
                        error {
                            message
                            code
                        }
                    }
                }
            }
        `;

        const result = await executeGraphQL(config, fetchFn, query, { slug, language });
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const response = result.value?.navigationMenus?.getNavigationMenu;
        if (!response) {
            return Result.fail(
                new ApiError('Navigation menus returned no response for "getNavigationMenu".')
            );
        }
        if (response.error) {
            return Result.fail(new ApiError(response.error.message, response.error.code));
        }

        const data = response.data as NavigationMenuFlat;
        const menu: NavigationMenu = { slug: data.slug, nodes: nest(data.nodes) };
        if (data.language) {
            menu.language = data.language;
        }
        return Result.ok(menu);
    }
);
