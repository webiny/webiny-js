import React from "react";
import { makeDecoratable } from "@webiny/react-composition";
import type { IFieldVM } from "./abstractions.js";

export interface FormFieldSlotProps {
    field: IFieldVM;
    children?: React.ReactNode;
}

/**
 * Around every field a form lays out, whatever its renderer is: also a plain component, and an
 * object renderer that draws its own inputs, which have no `FormFieldWrapper`. It renders the
 * field unchanged here: other apps decorate it, like the CMS does to mark what changed since
 * another revision.
 */
export const FormFieldSlot = makeDecoratable(
    "FormFieldSlot",
    ({ children }: FormFieldSlotProps) => {
        return <>{children}</>;
    }
);
