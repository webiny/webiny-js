import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { MoveDirection } from "../abstractions.js";
import { createNodeKinds } from "../editorNodeKinds.js";

export interface NodeTreeFocusAreaProps {
    presenter: MenuEditorPresenter.Interface;
    children: React.ReactNode;
}

/** Alt+arrow to the move it runs: ← outdent, → indent, ↑ / ↓ reorder. */
const ALT_MOVES: Record<string, MoveDirection> = {
    ArrowLeft: "outdent",
    ArrowRight: "indent",
    ArrowUp: "up",
    ArrowDown: "down"
};
const ARROW_KEYS = Object.keys(ALT_MOVES);

/** A row that can open: it has children, or it is a list node and previews are on (`canEdit`). */
const hasChildRows = (presenter: MenuEditorPresenter.Interface, id: string): boolean => {
    const node = EditorTree.findNode(presenter.vm.tree, id);
    if (!node) {
        return false;
    }
    return (
        node.children.length > 0 ||
        (presenter.vm.canEdit && createNodeKinds(presenter.vm.nodeTypes).expands(node.type))
    );
};

/**
 * The tree's focus target: admin-ui `Tree` takes no aria-label and its rows take no
 * focus, so this wrapper does, and its `onKeyDown` runs the tree keys on the selected row. Keys
 * act only when the wrapper itself has the event: a key pressed on a row
 * button or a menu inside it is that control's.
 */
export const NodeTreeFocusArea = createReactiveComponent(
    React.forwardRef<HTMLDivElement, NodeTreeFocusAreaProps>(function NodeTreeFocusArea(
        { presenter, children },
        ref
    ) {
        const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
            if (event.target !== event.currentTarget) {
                return;
            }
            /*
             * Alt+arrows always prevent the default, even when nothing moves, so the browser's
             * Back / Forward never fires from the tree. Tab is not a tree key:
             * focus leaves the tree.
             */
            const altMove = event.altKey && ARROW_KEYS.includes(event.key);
            const { vm } = presenter;
            const blocked =
                vm.dialog || presenter.build.vm.detailsOpen || presenter.revisions.vm.open;
            if (altMove) {
                event.preventDefault();
                if (!blocked) {
                    presenter.moveSelected(ALT_MOVES[event.key]);
                }
                return;
            }
            if (blocked) {
                return;
            }
            const selectedId = vm.selectedId;
            // Plain arrows prevent the default only when they act.
            let acted = false;
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                acted = presenter.selectSibling(event.key === "ArrowUp" ? "previous" : "next");
            } else if (event.key === "ArrowLeft") {
                if (selectedId !== null && vm.expandedIds.includes(selectedId)) {
                    presenter.setExpandedIds(vm.expandedIds.filter(id => id !== selectedId));
                    acted = true;
                }
            } else if (event.key === "ArrowRight") {
                if (
                    selectedId !== null &&
                    !vm.expandedIds.includes(selectedId) &&
                    hasChildRows(presenter, selectedId)
                ) {
                    presenter.setExpandedIds([...vm.expandedIds, selectedId]);
                    acted = true;
                }
            }
            if (acted) {
                event.preventDefault();
            }
        };

        return (
            <div
                ref={ref}
                role={"group"}
                tabIndex={0}
                aria-label={`${presenter.vm.title} nodes`}
                onKeyDown={onKeyDown}
            >
                {children}
            </div>
        );
    })
);
