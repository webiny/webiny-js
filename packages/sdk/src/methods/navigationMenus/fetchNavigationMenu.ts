import { Result } from "../../Result.js";
import { ApiError } from "../../errors.js";
import type { WebinyConfig } from "../../types.js";
import { executeGraphQL } from "../executeGraphQL.js";
import type { NavigationMenu } from "./navigationMenusTypes.js";
import type { NavigationMenuNode } from "./navigationMenusTypes.js";

export interface GetNavigationMenuParams {
    slug: string;
    language?: string;
    /** Extension fields to select on every node, e.g. ["icon"]. */
    extensionFields?: string[];
}

interface NavigationMenuResponseNode<TExtensions> extends Omit<
    NavigationMenuNode<TExtensions>,
    "extensions"
> {
    extensions?: TExtensions;
}

interface NavigationMenuResponseData<TExtensions> {
    slug: string;
    language?: string | null;
    nodes: NavigationMenuResponseNode<TExtensions>[];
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

    const data: NavigationMenuResponseData<TExtensions> = response.data;
    // The API returns no "extensions" when no extension fields are selected, the type promises an object.
    const nodes: NavigationMenuNode<TExtensions>[] = [];
    for (const node of data.nodes) {
        const extensions: TExtensions = node.extensions ?? ({} as TExtensions);
        nodes.push({ ...node, extensions });
    }
    const menu: NavigationMenu<TExtensions> = { slug: data.slug, nodes };
    if (data.language) {
        menu.language = data.language;
    }
    return Result.ok(menu);
};
