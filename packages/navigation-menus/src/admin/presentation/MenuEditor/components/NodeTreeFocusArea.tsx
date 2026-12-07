import React from "react";
import { observer } from "mobx-react-lite";
import { findNode } from "~/admin/domain/menuTree/treeQueries.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import { createNodeKinds } from "../editorNodeKinds.js";

export interface NodeTreeFocusAreaProps {
    presenter: IMenuEditorPresenter;
    children: React.ReactNode;
}

/** A row that can open: it has children, or it is a list node and previews are on (`canEdit`). */
const hasChildRows = (presenter: IMenuEditorPresenter, id: string): boolean => {
    const node = findNode(presenter.vm.tree, id);
    if (!node) {
        return false;
    }
    return (
        node.children.length > 0 ||
        (presenter.vm.canEdit && createNodeKinds(presenter.vm.nodeTypes).expands(node.type))
    );
};

/**
 * The tree's focus target (Decision 10): admin-ui `Tree` takes no aria-label and its rows take no
 * focus, so this wrapper does, and its `onKeyDown` runs the tree keys on the selected row. Keys
 * act only when the wrapper itself has the event (controller ruling P5): a key pressed on a row
 * button or a menu inside it is that control's.
 */
export const NodeTreeFocusArea = observer(
    React.forwardRef<HTMLDivElement, NodeTreeFocusAreaProps>(function NodeTreeFocusArea(
        { presenter, children },
        ref
    ) {
        const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
            if (event.target !== event.currentTarget) {
                return;
            }
            const { vm } = presenter;
            if (vm.dialog || presenter.build.vm.detailsOpen || presenter.revisions.vm.open) {
                return;
            }
            const selectedId = vm.selectedId;

            // Each key prevents the default only when it acts, so Tab can always leave the tree.
            let acted = false;
            if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
                acted = presenter.moveSelected(event.key === "ArrowUp" ? "up" : "down");
            } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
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
            } else if (event.key === "Tab") {
                acted = presenter.moveSelected(event.shiftKey ? "outdent" : "indent");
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
