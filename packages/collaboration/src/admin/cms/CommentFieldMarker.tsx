import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button, Tooltip } from "@webiny/admin-ui";
import { ReactComponent as AddCommentIcon } from "@webiny/icons/add_comment.svg";
import { ReactComponent as ChatBubbleIcon } from "@webiny/icons/chat_bubble_outline.svg";
import type { IFieldVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import { useCommentsPresenter } from "~/admin/presentation/comments/useComments.js";
import "~/admin/presentation/comments/styles.js";

interface CommentFieldMarkerProps {
    field: IFieldVM;
    /**
     * Locator this marker anchors on. For list-nested fields this is the id-based locator (unique
     * per array item) resolved by the decorator; defaults to the field's `qualifiedName`.
     */
    locator?: string;
}

/**
 * Per-field comment control in the CMS entry form: a small ghost button in the field's label row.
 * A field with comments shows their count, always visible; clicking it toggles the panel filtered
 * to this field, and the button stays pressed while that filter is open. A field without comments
 * shows a "Comment" button only while the field is hovered or has focus inside it. Renders nothing
 * outside the entry editor (no contentId loaded).
 */
export const CommentFieldMarker = createReactiveComponent(
    ({ field, locator: locatorProp }: CommentFieldMarkerProps) => {
        const presenter = useCommentsPresenter();
        const { vm } = presenter;

        if (!vm.contentId) {
            return null;
        }

        const locator = locatorProp ?? field.qualifiedName;
        const fieldLabel = field.label || field.name;
        const count = vm.threads.filter(thread => thread.locator === locator).length;

        if (count > 0) {
            const pressed = vm.isOpen && vm.filterLocator === locator;
            return (
                <Tooltip
                    content={"Show comments"}
                    trigger={
                        <Button
                            variant={pressed ? "secondary" : "ghost"}
                            size={"sm"}
                            icon={<ChatBubbleIcon />}
                            text={count}
                            aria-label={`${count} comment${count === 1 ? "" : "s"} on ${fieldLabel}`}
                            aria-pressed={pressed}
                            containerClassName="wby-collab-marker"
                            onClick={() =>
                                pressed ? presenter.closePanel() : presenter.openForField(locator)
                            }
                        />
                    }
                />
            );
        }

        return (
            <Tooltip
                content={"Add comment"}
                trigger={
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        icon={<AddCommentIcon />}
                        text={"Comment"}
                        aria-label={`Add a comment to ${fieldLabel}`}
                        containerClassName="wby-collab-marker wby-collab-marker--add"
                        onClick={() => presenter.openPanel(locator)}
                    />
                }
            />
        );
    }
);
