import { createFeature } from "@webiny/feature/admin";
import { PendingRevisionIssues as Abstraction } from "./abstractions.js";
import { PendingRevisionIssues } from "./PendingRevisionIssues.js";

/*
 * Registered at the root: each editor route has its own child container, and the issues must
 * reach the editor of the route opened next.
 */
export const PendingRevisionIssuesFeature = createFeature({
    name: "NavigationMenus/PendingRevisionIssues",
    register(container) {
        container.register(PendingRevisionIssues).inSingletonScope();
    },
    resolve(container) {
        return {
            issues: container.resolve(Abstraction)
        };
    }
});
