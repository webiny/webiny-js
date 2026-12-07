import { compareStructural } from "mobx";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

/**
 * Two sends of a list node give the same preview: same node, `data`, placement and title
 * emptiness (the preview's trigger key, 7c review I6a).
 */
export const sameListPreviewInput = (a: EditorNode, b: EditorNode): boolean =>
    a.id === b.id &&
    compareStructural(a.data, b.data) &&
    (a.expandPlacement ?? "children") === (b.expandPlacement ?? "children") &&
    !a.title === !b.title;
