import { Result } from "../../Result.js";
import { ApiError } from "../../errors.js";
import type { WebinyConfig } from "../../types.js";
import { executeGraphQL } from "../executeGraphQL.js";
import type { NavigationMenu, NavigationMenuNode } from "./navigationMenusTypes.js";

export interface GetNavigationMenuParams {
    slug: string;
    language?: string;
    /** Extension fields to select on every node, e.g. ["icon"]. */
    extensionFields?: string[];
}

/**
 * Runs the website read query and returns the menu with the flat node list, as the API returns it.
 */
export const fetchNavigationMenu = async <TExtensions>(
    config: WebinyConfig,
    fetchFn: typeof fetch,
    params: GetNavigationMenuParams
): Promise<Result<NavigationMenu<TExtensions>, ApiError | Error>> => {
    const { slug, language, extensionFields } = params;
    const extensions = extensionFields?.length ? `extensions { ${extensionFields.join(" ")} }` : "";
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

    const data = response.data as {
        slug: string;
        language?: string | null;
        nodes: Partial<NavigationMenuNode<TExtensions>>[];
    };
    // The API returns no "extensions" when no extension fields are selected, the type promises an object.
    const nodes = data.nodes.map(node => ({
        ...node,
        extensions: node.extensions ?? ({} as TExtensions)
    })) as NavigationMenuNode<TExtensions>[];
    const menu: NavigationMenu<TExtensions> = { slug: data.slug, nodes };
    if (data.language) {
        menu.language = data.language;
    }
    return Result.ok(menu);
};
