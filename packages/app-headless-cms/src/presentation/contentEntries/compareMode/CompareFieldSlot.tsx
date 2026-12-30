import React from "react";
import { useCallback } from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import { FormFieldSlot } from "@webiny/app-admin/features/formModel/FormFieldSlot.js";
import type { FormFieldSlotProps } from "@webiny/app-admin/features/formModel/FormFieldSlot.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { MarkOwnerContext } from "./MarkOwner.js";
import { useMarkOwner } from "./MarkOwner.js";
import { ChangeMarks } from "./changes/ChangeMarks.js";
import { Anchor } from "./align/Anchor.js";

/**
 * Marks the fields that `CompareFieldHighlight` does not reach, because their renderer has no
 * `FormFieldWrapper`: a plain component, an object renderer that draws its own inputs, or an
 * object whose fields are in a closed accordion. A field with marks of its own inside gets
 * nothing here. With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldSlot = FormFieldSlot.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldSlot(props: FormFieldSlotProps) {
        const context = useCompareHighlight();
        const path = props.field.scopedName;
        const contentRef = useRef<HTMLDivElement>(null);
        const [owners, setOwners] = useState(0);
        // A field that draws nothing, like a hidden one, has no place for a mark.
        const [empty, setEmpty] = useState(true);
        const addOwner = useCallback(() => {
            setOwners(count => count + 1);
            return () => setOwners(count => count - 1);
        }, []);

        const shown = !context?.changedOnly || context.diff.touches(context.side, path);
        useMarkOwner(!!context && shown && !empty);

        // After every render: what the renderer draws can change with any of them.
        useLayoutEffect(() => {
            setEmpty(!contentRef.current?.hasChildNodes());
        });

        if (!context) {
            return <Original {...props} />;
        }
        if (!shown) {
            return null;
        }

        const { diff, side } = context;
        const marked = owners === 0 && !empty;
        const inside = diff.touches(side, path) ? "changed" : undefined;
        // An object has no change of its own when a field inside it changed.
        const change = props.field.type === "object" ? inside : diff.changeAt(side, path);

        return (
            <Anchor
                anchor={marked ? `${context.anchorKey(path)}:slot` : undefined}
                data-compare-field={empty ? undefined : path}
            >
                <div className={cn(marked && "relative -mx-sm -my-xs px-sm py-xs")}>
                    {/* The elements stay the same, so an input inside keeps its focus. */}
                    <div ref={contentRef}>
                        <MarkOwnerContext.Provider value={addOwner}>
                            <Original {...props} />
                        </MarkOwnerContext.Provider>
                    </div>
                    {marked ? <ChangeMarks context={context} path={path} change={change} /> : null}
                </div>
            </Anchor>
        );
    });
});
