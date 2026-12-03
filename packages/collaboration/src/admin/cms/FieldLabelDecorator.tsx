import React, { useId, useLayoutEffect } from "react";
import { FormComponentLabel } from "@webiny/admin-ui";
import { useFieldCommentSlot } from "./FieldCommentSlot.js";

/**
 * Renders a field's comment control at the right end of the field's label row, after any appendix
 * the label already has (a character count, for example). Outside a commentable field, and for a
 * label with no text, the label renders unchanged.
 */
export const FieldLabelDecorator = FormComponentLabel.createDecorator(Original => {
    return function FieldLabelWithComments(props) {
        const slot = useFieldCommentSlot();
        const ownerId = useId();
        const owns = !!slot && !!props.text && slot.claim(ownerId);
        const setInLabel = slot?.setInLabel;

        useLayoutEffect(() => {
            if (!setInLabel || !owns) {
                return;
            }
            setInLabel(ownerId, true);
            return () => setInLabel(ownerId, false);
        }, [setInLabel, owns, ownerId]);

        if (!slot || !owns) {
            return <Original {...props} />;
        }

        return (
            <div
                className={
                    "flex items-center gap-sm min-h-lg mb-xs [&>div:first-child]:flex-1 [&>div:first-child]:min-w-0 [&>div:first-child]:mb-0"
                }
            >
                <Original {...props} />
                {slot.control}
            </div>
        );
    };
});
