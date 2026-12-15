import React from "react";
import type { Container } from "@webiny/di";
import type { RenderResult } from "@testing-library/react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { StepFormKit } from "./stepFormKit.js";

export interface StepFormFieldRendererProps {
    field: FormModel.FieldVM;
}

export interface RenderStepFormFieldParams {
    form: FormModel.Interface;
    name: string;
    Renderer: React.ComponentType<StepFormFieldRendererProps>;
    kit?: StepFormKit;
    // A container of real presenters, in place of the kit's fakes.
    container?: Container;
}

// Renders one field renderer of a real form over the kit's fake presenters; re-renders on field changes.
export const renderStepFormField = (params: RenderStepFormFieldParams): RenderResult => {
    const { form, name, Renderer } = params;
    const container = params.container ?? (params.kit ?? new StepFormKit()).container;

    const Host = createReactiveComponent(function Host() {
        return <Renderer field={form.field(name).vm} />;
    });

    return renderWithContainer(<Host />, container);
};
