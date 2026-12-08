import { type CmsHandlerEvent } from "~tests/testHelpers/useHandler.js";
import { useHandler } from "~tests/testHelpers/useHandler.js";
import { createAuthorWithSearchableJson } from "~tests/__helpers/models/authorWithSearchableJson.js";
import { createDefaultGroup } from "~tests/__helpers/groups/defaultGroup.js";

export const createAuthorWithSearchableJsonContextHandler = () => {
    const path = "manage";
    const result = useHandler({
        path,
        plugins: [createDefaultGroup(), createAuthorWithSearchableJson()]
    });

    return {
        ...result,
        handler: async (payload?: Partial<CmsHandlerEvent>) => {
            return result.handler({
                path,
                headers: {
                    "x-webiny-cms-endpoint": "manage",
                    "x-tenant": result.tenant.id,
                    ...payload?.headers
                },
                ...payload
            });
        }
    };
};
