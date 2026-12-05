import { createFeature } from "@webiny/feature/admin";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";

// Transient (Decision 22): every `useFeature` resolve is a new editor, so views never share state.
export const MenuEditorPresenterFeature = createFeature({
    name: "NavigationMenus/MenuEditorPresenter",
    register(container) {
        container.register(BuildStatusPresenter);
        container.register(MenuEditorPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
