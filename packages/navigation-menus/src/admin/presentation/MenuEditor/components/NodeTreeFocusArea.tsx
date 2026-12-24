import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { NodeTreePresenter } from "~/admin/presentation/MenuEditor/NodeTree/abstractions.js";

export interface NodeTreeFocusAreaProps {
    presenter: NodeTreePresenter.Interface;
    children: React.ReactNode;
}

/*
 * admin-ui `Tree` takes no aria-label and its rows take no focus, so this wrapper does. Keys act
 * only when the wrapper itself has the event: a key pressed on a row button or a menu inside it is
 * that control's.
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
            const prevent = presenter.handleTreeKey({ key: event.key, altKey: event.altKey });
            if (prevent) {
                event.preventDefault();
            }
        };

        return (
            <div
                ref={ref}
                role={"group"}
                tabIndex={0}
                aria-label={presenter.vm.label}
                onKeyDown={onKeyDown}
            >
                {children}
            </div>
        );
    })
);
