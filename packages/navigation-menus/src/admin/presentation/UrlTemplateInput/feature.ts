import { createFeature } from "@webiny/feature/admin";
import { UrlTemplateInputPresenter as PresenterAbstraction } from "./abstractions.js";
import { UrlTemplateInputPresenter } from "./UrlTemplateInputPresenter.js";

/*
 * Resolve the presenter (`useFeature`) inside the settings screen's or editor's scoped container:
 * the placeholders repository (per-visit cache) is registered there.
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
