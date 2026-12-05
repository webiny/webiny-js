import { createFeature } from "@webiny/feature/admin";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";

// Transient (Decision 22): every `useFeature` resolve is a new editor, so views never share state.
export const MenuEditorPresenterFeature = createFeature({
    name: "NavigationMenus/MenuEditorPresenter",
    register(container) {
        container.register(BuildStatusPresenter);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.register(NodeFormPresenter);
        container.register(MenuEditorPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
