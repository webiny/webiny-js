import { compareStructural } from "mobx";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

/** What a list node sends to its preview. */
export class ListPreviewInput {
    /**
     * Two sends of a list node give the same preview: same node, `data`, placement and title
     * emptiness (the preview's trigger key).
     */
    public static same(a: EditorNode, b: EditorNode): boolean {
        return (
            a.id === b.id &&
            compareStructural(a.data, b.data) &&
            (a.expandPlacement ?? "children") === (b.expandPlacement ?? "children") &&
            !a.title === !b.title
        );
    }
}
