import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { NodeFormVm } from "../NodeForm/abstractions.js";

export interface NodeFormProps {
    presenter: MenuEditorPresenter.Interface;
    node: EditorNode;
    vm: NodeFormVm;
}
