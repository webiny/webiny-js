import { createFeature } from "@webiny/feature/admin";
import { UrlTemplateInputPresenter as PresenterAbstraction } from "./abstractions.js";
import { UrlTemplateInputPresenter } from "./UrlTemplateInputPresenter.js";

/**
 * Transient: every input owns its state. Registered at the root, but the presenter must be resolved
 * (`useFeature`) inside the settings screen's or the editor's scoped container: that is where the
 * placeholders repository (and its per-visit cache) is registered.
 */
export const UrlTemplateInputPresenterFeature = createFeature({
    name: "NavigationMenus/UrlTemplateInputPresenter",
    register(container) {
        container.register(UrlTemplateInputPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
