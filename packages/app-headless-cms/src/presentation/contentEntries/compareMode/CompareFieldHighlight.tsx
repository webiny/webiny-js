import React from "react";
import { useContext } from "react";
import { useContainer } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { CompareHighlightContext } from "./CompareHighlightContext.js";

interface WrapperProps {
    field: FormModel.FieldVM;
    children?: React.ReactNode;
}

/** Puts a bar beside a field that changed, inside a `CompareHighlightProvider`. */
export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useContext(CompareHighlightContext);
        const container = useContainer();

        if (!context || context.container !== container) {
            return <Original {...props} />;
        }

        const change = context.diff.changeAt(context.side, props.field.scopedName);
        if (!change) {
            return <Original {...props} />;
        }

        return (
            <div className={"relative"} data-compare-change={change}>
                <div
                    aria-hidden={true}
                    className={
                        "absolute top-0 bottom-0 left-[-12px] w-[3px] rounded-full bg-warning"
                    }
                />
                <Original {...props} />
            </div>
        );
    });
});
