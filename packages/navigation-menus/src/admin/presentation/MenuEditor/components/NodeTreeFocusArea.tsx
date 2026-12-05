import React from "react";
import { observer } from "mobx-react-lite";
import type { IMenuEditorPresenter } from "../abstractions.js";

export interface NodeTreeFocusAreaProps {
    presenter: IMenuEditorPresenter;
    children: React.ReactNode;
}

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
            const canMove = !vm.readOnly && !vm.saving && vm.moveDisabledReason === null;

            if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
                if (selectedId === null || !canMove) {
                    return;
                }
                event.preventDefault();
                presenter.moveSelected(event.key === "ArrowUp" ? "up" : "down");
                return;
            }
            switch (event.key) {
                case "ArrowUp":
                case "ArrowDown":
                    event.preventDefault();
                    presenter.selectSibling(event.key === "ArrowUp" ? "previous" : "next");
                    return;
                case "ArrowLeft":
                    if (selectedId === null || !vm.expandedIds.includes(selectedId)) {
                        return;
                    }
                    event.preventDefault();
                    presenter.setExpandedIds(vm.expandedIds.filter(id => id !== selectedId));
                    return;
                case "ArrowRight":
                    if (selectedId === null || vm.expandedIds.includes(selectedId)) {
                        return;
                    }
                    event.preventDefault();
                    presenter.setExpandedIds([...vm.expandedIds, selectedId]);
                    return;
                case "Tab":
                    if (selectedId === null || !canMove) {
                        return;
                    }
                    event.preventDefault();
                    presenter.moveSelected(event.shiftKey ? "outdent" : "indent");
                    return;
                default:
                    return;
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
