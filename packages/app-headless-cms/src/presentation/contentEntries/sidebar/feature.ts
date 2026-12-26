import { createFeature } from "@webiny/feature/admin";
import { EntrySidebarPresenter as Abstraction } from "./abstractions.js";
import { EntrySidebarPresenter } from "./EntrySidebarPresenter.js";

export const EntrySidebarFeature = createFeature({
    name: "CmsContentEntries/EntrySidebar",
    register(container) {
        // One per editor, so the panels and whoever opens them share one state.
        container.register(EntrySidebarPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
