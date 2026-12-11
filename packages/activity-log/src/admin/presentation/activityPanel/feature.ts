import { createFeature } from "@webiny/feature/admin";
import { ActivityPanelPresenter as PresenterAbstraction } from "./abstractions.js";
import { ActivityPanelPresenter } from "./ActivityPanelPresenter.js";

export const ActivityPanelFeature = createFeature({
    name: "ActivityLog/Admin/ActivityPanel",
    register(container) {
        // Singleton, so the header toggle and the panel share one state.
        container.register(ActivityPanelPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(PresenterAbstraction)
        };
    }
});
