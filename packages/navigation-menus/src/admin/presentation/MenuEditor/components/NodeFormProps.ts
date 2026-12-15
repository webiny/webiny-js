import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { NodeFormVm } from "~/admin/presentation/MenuEditor/NodeForm/abstractions.js";

export interface NodeFormProps {
    presenter: MenuEditorPresenter.Interface;
    node: EditorNode;
    vm: NodeFormVm;
}
