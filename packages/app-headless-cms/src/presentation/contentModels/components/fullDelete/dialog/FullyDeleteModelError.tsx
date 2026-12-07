import React from "react";
import { makeDecoratable } from "@webiny/react-composition";
import { Alert } from "@webiny/admin-ui";
import type { CmsModel } from "~/types.js";
import type { FullyDeleteModelDialogError } from "../types.js";

export interface FullyDeleteModelErrorProps {
    model: CmsModel;
    error: FullyDeleteModelDialogError;
}

/*
 * The error a refused model delete ends with. Decoratable, so a package that blocks the delete
 * (for example a workflow bound to the model) can explain its own refusal: it narrows `error` with
 * `error.is(code)`, typed when it adds its error to `IDeleteModelErrors`.
 */
export const FullyDeleteModelError = makeDecoratable(
    "FullyDeleteModelError",
    (props: FullyDeleteModelErrorProps) => {
        return <Alert type={"danger"}>{props.error.message}</Alert>;
    }
);
