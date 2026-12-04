import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { CmsNavigationMenusFeature } from "~/api/CmsNavigationMenusFeature.js";
import { PrivateTestModel } from "./PrivateTestModel.js";

type UseHandlerParams = Omit<CmsTestHandlerParams, "setup">;

export const useHandler = <C extends ApiCoreContext = ApiCoreContext>(
    params: UseHandlerParams = {}
) => {
    const { getContext } = createCmsTestHandler({
        ...params,
        legacyPlugins: [...[params.legacyPlugins].flat(Infinity as 1).filter(Boolean)],
        setup: container => {
            container.register(PrivateTestModel);
            CmsNavigationMenusFeature.register(container);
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
