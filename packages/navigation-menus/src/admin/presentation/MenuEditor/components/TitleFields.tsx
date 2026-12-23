import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { NodeOriginalTitle } from "./NodeOriginalTitle.js";
import type { NodeFormProps } from "./NodeFormProps.js";
import { TitleField } from "./TitleField.js";

export const TitleFields = createReactiveComponent((props: NodeFormProps) => (
    <>
        <TitleField {...props} />
        {props.vm.copy ? <NodeOriginalTitle copy={props.vm.copy} /> : null}
    </>
));
