import { compareStructural } from "mobx";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

export class ListPreviewInput {
    public static same(a: EditorNode, b: EditorNode): boolean {
        return (
            a.id === b.id &&
            compareStructural(a.data, b.data) &&
            (a.expandPlacement ?? "children") === (b.expandPlacement ?? "children") &&
            !a.title === !b.title
        );
    }
}
