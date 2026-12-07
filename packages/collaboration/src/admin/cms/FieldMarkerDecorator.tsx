import React from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useContainer } from "@webiny/app";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { IFieldVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import { useCommentMarkersContext } from "./CommentMarkersContext.js";
import { CommentFieldMarker } from "./CommentFieldMarker.js";
import { FieldCommentSlotProvider } from "./FieldCommentSlot.js";
import type { FieldCommentSlot } from "./FieldCommentSlot.js";

interface WrapperProps {
    field: IFieldVM;
    children?: React.ReactNode;
}

/**
 * Decorates the shared per-field wrapper to mount a comment marker on each field. Renders the
 * marker only for fields belonging to the entry form comments are active for: the context carries
 * that form's DI container, and a field rendered in a different container (e.g. the child
 * container of a referenced-entry create/edit drawer) is left untouched. Passes through unchanged
 * on every other form (no context provider) with zero layout impact.
 */
export const FieldMarkerDecorator = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function FieldMarkerWrapper(props: WrapperProps) {
        const { contentId, container, itemLocators } = useCommentMarkersContext();
        const currentContainer = useContainer();
        const labelOwner = useRef<string | null>(null);
        const [inLabel, setInLabel] = useState(false);
        // Stable across renders, so the label row's layout effect doesn't re-run on every render.
        const slotApi = useMemo<Omit<FieldCommentSlot, "control">>(
            () => ({
                claim: ownerId => {
                    if (labelOwner.current === null || labelOwner.current === ownerId) {
                        labelOwner.current = ownerId;
                        return true;
                    }
                    return false;
                },
                setInLabel: (ownerId, value) => {
                    if (!value && labelOwner.current === ownerId) {
                        labelOwner.current = null;
                    }
                    setInLabel(value);
                }
            }),
            []
        );

        // Active only inside the entry form that owns the comments panel — not in a nested
        // referenced-entry drawer (rendered in a child container) or any unrelated form.
        const active = !!contentId && container === currentContainer;

        if (!active) {
            // Reset the slot, so labels in a nested form (a referenced-entry drawer) never pick up
            // an outer field's control.
            return (
                <FieldCommentSlotProvider value={null}>
                    <Original {...props} />
                </FieldCommentSlotProvider>
            );
        }

        // Fields nested inside a list item resolve to an id-based locator (unique per array
        // element); every other field anchors on its plain `qualifiedName`. The map is keyed by the
        // exact rendered `IFieldVM`, so a list item's leaf matches this render's instance.
        const locator = itemLocators.get(props.field)?.locator ?? props.field.qualifiedName;
        const control = <CommentFieldMarker field={props.field} locator={locator} />;

        // The field's label row renders the control (see `FieldLabelDecorator`). A field with no
        // label row (an object's accordion, a field without a label) keeps it in the top-right
        // corner of the field instead.
        const slot: FieldCommentSlot = { ...slotApi, control };

        return (
            <FieldCommentSlotProvider value={slot}>
                <div className="group/collab-field relative">
                    <Original {...props} />
                    {inLabel ? null : <div className={"absolute top-0 right-0 z-3"}>{control}</div>}
                </div>
            </FieldCommentSlotProvider>
        );
    });
});
