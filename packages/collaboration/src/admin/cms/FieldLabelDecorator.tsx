import React from "react";
import { useId } from "react";
import { useLayoutEffect } from "react";
import { useState } from "react";
import { FormComponentLabel } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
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
        const [owns, setOwns] = useState(false);
        const claim = slot?.claim;
        const setInLabel = slot?.setInLabel;
        const hasText = !!props.text;

        // Claims the control after commit rather than during render, so a render React throws away
        // never holds the claim. The layout effect runs before paint, so the control doesn't flash
        // in the field's corner first.
        useLayoutEffect(() => {
            if (!claim || !setInLabel || !hasText || !claim(ownerId)) {
                return;
            }
            setOwns(true);
            setInLabel(ownerId, true);
            return () => {
                setOwns(false);
                setInLabel(ownerId, false);
            };
        }, [claim, setInLabel, hasText, ownerId]);

        if (!slot || !owns) {
            return <Original {...props} />;
        }

        return (
            <div className={"flex items-center gap-sm min-h-lg mb-xs"}>
                <Original {...props} className={cn(props.className, "flex-1 min-w-0 mb-0")} />
                {slot.control}
            </div>
        );
    };
});
