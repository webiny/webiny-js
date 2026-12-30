import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { useCompareHighlight } from "./CompareHighlightContext.js";
import { useMarkOwner } from "./MarkOwner.js";
import { ChangeMarks } from "./changes/ChangeMarks.js";
import { Anchor } from "./align/Anchor.js";

interface WrapperProps {
    field: FormModel.FieldVM;
    children?: React.ReactNode;
}

/**
 * Marks a field on either side of compare mode, inside a `CompareHighlightProvider`. Every field
 * is an anchor the two sides line up at.
 *
 * A changed field gets a bar on its left in the colour of the change: a field that gained a value
 * is added and one that lost it is removed. An edited text field has the words only that side has
 * marked: removed words on the baseline, added words on the open revision. The field keeps its own
 * input or editor, and the marks are painted over it.
 * With "Changed" on, a field with no change at, inside or around it is not rendered.
 */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useCompareHighlight();
        const path = props.field.scopedName;
        const shown = !context?.changedOnly || context.diff.touches(context.side, path);
        useMarkOwner(!!context && shown);
        if (!context) {
            return <Original {...props} />;
        }
        if (!shown) {
            return null;
        }

        const change = context.diff.changeAt(context.side, path);

        /*
         * The same elements whether the field has changed or not, so the input is not mounted
         * again, and does not lose focus, when typing makes it a change or undoes one.
         */
        return (
            <Anchor anchor={context.anchorKey(path)}>
                <div
                    className={"relative -mx-sm -my-xs rounded-md px-sm py-xs"}
                    data-compare-change={change ?? undefined}
                >
                    <Original {...props} />
                    <ChangeMarks context={context} path={path} change={change} />
                </div>
            </Anchor>
        );
    });
});
