import { Route } from "@webiny/app-admin";

export const Routes = {
    Pages: {
        Workflows: new Route({
            name: "WebsiteBuilder/PageWorkflow",
            path: "/website-builder/workflows",
            // The model the editor opens first, by `modelId`.
            params: zod => {
                return {
                    modelId: zod.string().optional()
                };
            }
        }),
        WorkflowStateList: new Route({
            name: "WebsiteBuilder/Pages/WorkflowStateList",
            path: "/website-builder/pages/content-reviews",
            params: zod => {
                return {
                    scope: zod.string().optional(),
                    state: zod.string().optional()
                };
            }
        })
    }
};
