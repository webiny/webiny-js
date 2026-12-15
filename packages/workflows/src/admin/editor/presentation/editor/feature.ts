import { createFeature } from "@webiny/feature/admin";
import { WorkflowEditorPresenter as Abstraction } from "./abstractions.js";
import { WorkflowEditorPresenter } from "./WorkflowEditorPresenter.js";

export const WorkflowEditorPresenterFeature = createFeature({
    name: "Workflows/WorkflowEditorPresenter",
    register(container) {
        // A singleton: the step drawer and the sub-presenters share this editor's session; `dispose` resets it.
        container.register(WorkflowEditorPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
