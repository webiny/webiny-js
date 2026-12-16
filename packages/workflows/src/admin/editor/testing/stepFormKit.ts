import { Container } from "@webiny/di";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { StepDrawerPresenter } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { FakeEditorOptionsPresenter } from "./fakeEditorOptionsPresenter.js";
import { FakeReferenceOptionsPresenter } from "./fakeReferenceOptionsPresenter.js";
import { FakeStepDrawerPresenter } from "./fakeStepDrawerPresenter.js";

export class StepFormKit {
    readonly container = new Container();
    readonly drawer = new FakeStepDrawerPresenter();
    readonly editorOptions = new FakeEditorOptionsPresenter();
    readonly referenceOptions = new FakeReferenceOptionsPresenter();

    constructor() {
        this.container.registerInstance(StepDrawerPresenter, this.drawer);
        this.container.registerInstance(EditorOptionsPresenter, this.editorOptions);
        this.container.registerInstance(ReferenceOptionsPresenter, this.referenceOptions);
    }
}
