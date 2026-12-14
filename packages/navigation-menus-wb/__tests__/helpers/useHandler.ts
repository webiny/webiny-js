import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { WebsiteBuilderFeature } from "@webiny/api-website-builder";
import { Extension as LanguagesExtension } from "@webiny/languages/api/Extension.js";
import { Extension as NavigationMenusExtension } from "@webiny/navigation-menus/api/Extension.js";
import { BuildTaskStatus } from "@webiny/navigation-menus/api/features/BuildTaskStatus/abstractions.js";
import { WbNavigationMenusFeature } from "~/api/WbNavigationMenusFeature.js";
import { NoopTaskService } from "@webiny/navigation-menus/testing/index.js";
import { FakeBuildTaskStatus } from "@webiny/navigation-menus/testing/index.js";

interface UseHandlerParams extends Omit<CmsTestHandlerParams, "setup"> {
    /** Register the Languages extension. On by default. */
    languages?: boolean;
    /**
     * Register the real navigation menus extension, with fake task service and build status,
     * instead of the no-op watch trigger. Off by default.
     */
    navigationMenus?: boolean;
}

export const useHandler = <C extends ApiCoreContext = ApiCoreContext>({
    languages = true,
    navigationMenus = false,
    ...params
}: UseHandlerParams = {}) => {
    const { getContext, invoke } = createCmsTestHandler({
        ...params,
        legacyPlugins: [...[params.legacyPlugins].flat(Infinity as 1).filter(Boolean)],
        setup: container => {
            if (navigationMenus) {
                container.registerInstance(TaskService, new NoopTaskService());
                container.registerInstance(BuildTaskStatus, new FakeBuildTaskStatus());
            }
            WebsiteBuilderFeature.register(container);
            if (languages) {
                LanguagesExtension.register(container);
            }
            if (navigationMenus) {
                NavigationMenusExtension.register(container);
            }
            WbNavigationMenusFeature.register(container);
            if (!navigationMenus) {
                container.registerInstance(NavigationMenuWatchTrigger, { execute: async () => {} });
            }
        }
    });

    return {
        identity: params.identity === undefined ? DEFAULT_IDENTITY : params.identity,
        tenant: { id: "root" },
        handler: () => getContext<C>(),
        /** A GraphQL request to `/graphql`, with this handler's identity and permissions. */
        invoke
    };
};

const DEFAULT_IDENTITY = { id: "id-12345678", type: "admin", displayName: "John Doe" };
