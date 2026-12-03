import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { WebsiteBuilderFeature } from "@webiny/api-website-builder";
import { Extension as LanguagesExtension } from "@webiny/languages/api/Extension.js";
import { WbNavigationMenusFeature } from "~/api/WbNavigationMenusFeature.js";

interface UseHandlerParams extends Omit<CmsTestHandlerParams, "setup"> {
    /** Register the Languages extension. On by default. */
    languages?: boolean;
}

export const useHandler = <C extends ApiCoreContext = ApiCoreContext>({
    languages = true,
    ...params
}: UseHandlerParams = {}) => {
    const { getContext } = createCmsTestHandler({
        ...params,
        legacyPlugins: [...[params.legacyPlugins].flat(Infinity as 1).filter(Boolean)],
        setup: container => {
            WebsiteBuilderFeature.register(container);
            if (languages) {
                LanguagesExtension.register(container);
            }
            WbNavigationMenusFeature.register(container);
            container.registerInstance(NavigationMenuWatchTrigger, { execute: async () => {} });
        }
    });

    return {
        identity: params.identity === undefined ? DEFAULT_IDENTITY : params.identity,
        tenant: { id: "root" },
        handler: () => getContext<C>()
    };
};

const DEFAULT_IDENTITY = { id: "id-12345678", type: "admin", displayName: "John Doe" };
