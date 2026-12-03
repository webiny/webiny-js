import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as AddCommentIcon } from "@webiny/icons/add_comment.svg";
import { ReactComponent as CommentIcon } from "@webiny/icons/comment.svg";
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
 * Per-field affordance in the CMS entry form: a comment-count button when the field has open
 * threads, otherwise a "Comment" button revealed on hover or keyboard focus. Clicking opens the
 * panel focused on this field. Renders nothing outside the entry editor (no contentId loaded).
 */
export const CommentFieldMarker = createReactiveComponent(
    ({ field, locator: locatorProp }: CommentFieldMarkerProps) => {
        const presenter = useCommentsPresenter();
        const { vm } = presenter;

        if (!vm.contentId) {
            return null;
        }

        const locator = locatorProp ?? field.qualifiedName;
        const count = vm.threads.filter(thread => thread.locator === locator).length;

        if (count > 0) {
            const label = `Show ${count} comment${count === 1 ? "" : "s"} on this field`;
            return (
                <Button
                    variant={"tertiary"}
                    size={"sm"}
                    icon={<CommentIcon />}
                    text={count}
                    title={label}
                    aria-label={label}
                    containerClassName="wby-collab-marker"
                    onClick={() => presenter.openForField(locator)}
                />
            );
        }

        return (
            <Button
                variant={"tertiary"}
                size={"sm"}
                icon={<AddCommentIcon />}
                text={"Comment"}
                title={"Add comment"}
                containerClassName="wby-collab-marker wby-collab-marker--add"
                onClick={() => presenter.openPanel(locator)}
            />
        );
    }
);
