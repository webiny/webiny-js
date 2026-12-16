import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { NodeOriginalTitle } from "./NodeOriginalTitle.js";
import type { NodeFormProps } from "./NodeFormProps.js";
import { TitleField } from "./TitleField.js";

/** The Title with the original's title under it in a copy. */
export const TitleFields = createReactiveComponent((props: NodeFormProps) => (
    <>
        <TitleField {...props} />
        {props.vm.copy ? <NodeOriginalTitle copy={props.vm.copy} /> : null}
    </>
));
