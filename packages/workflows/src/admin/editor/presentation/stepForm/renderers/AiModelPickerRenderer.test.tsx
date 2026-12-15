// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { createEditorOptions } from "~/admin/editor/testing/createEditorOptions.js";
import { StepFormKit } from "~/admin/editor/testing/stepFormKit.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";
import { renderStepFormField } from "~/admin/editor/testing/renderStepFormField.js";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import { createPickerOption } from "~/admin/editor/testing/createPickerOption.js";
import { buildAiStepForm } from "../buildAiStepForm.js";
import { AiModelPickerRenderer } from "./AiModelPickerRenderer.js";

interface ModelPickerStubProps {
    label: string;
    description?: string;
    icon?: string;
    clearable?: boolean;
    required?: boolean;
    value: string | null;
    selected: PickerOption | null;
    options: PickerOption[];
    placeholder: string;
    disabled: boolean;
    error: string | null;
    onChange(id: string | null): void;
    onSearch(search: string): void;
}

// A stub of the Task 4 picker: it exposes the props the renderer passes and two buttons.
vi.mock("~/admin/components/picker/WorkflowPicker.js", async () => {
    const react = await import("react");
    return {
        WorkflowPicker: (props: ModelPickerStubProps) => {
            return react.createElement(
                "div",
                {
                    "data-testid": "model-picker",
                    "data-label": props.label,
                    "data-description": props.description ?? "",
                    "data-icon": props.icon ?? "",
                    "data-clearable": String(props.clearable ?? true),
                    "data-required": String(props.required ?? false),
                    "data-value": props.value ?? "",
                    "data-selected": props.selected?.label ?? "",
                    "data-warning": props.selected?.warning ?? "",
                    "data-options": props.options.map(option => option.id).join(","),
                    "data-placeholder": props.placeholder,
                    "data-disabled": String(props.disabled),
                    "data-error": props.error ?? ""
                },
                react.createElement(
                    "button",
                    { onClick: () => props.onChange("openai/gpt-fast") },
                    "pick"
                ),
                react.createElement("button", { onClick: () => props.onChange(null) }, "clear"),
                react.createElement("button", { onClick: () => props.onSearch("gpt") }, "search")
            );
        }
    };
});

const MODEL = createPickerOption({
    id: "anthropic/claude-balanced",
    label: "Claude Balanced",
    description: "Anthropic"
});

interface AiModelsSetup {
    loading: boolean;
    failed: boolean;
    options: PickerOption[];
    selected: PickerOption | null;
    empty: boolean;
}

const aiModels = (overrides: Partial<AiModelsSetup> = {}): AiModelsSetup => {
    return {
        loading: false,
        failed: false,
        options: [MODEL],
        selected: null,
        empty: false,
        ...overrides
    };
};

// The list state comes from the options presenter, the picker's options from the drawer.
const createKit = (setup: AiModelsSetup): StepFormKit => {
    const kit = new StepFormKit();
    let status: "loading" | "ready" | "failed" = "ready";
    if (setup.loading) {
        status = "loading";
    }
    if (setup.failed) {
        status = "failed";
    }
    kit.editorOptions.setVm(createEditorOptions({ aiModels: { status, items: [] } }));
    kit.drawer.setVm({
        aiModels: { options: setup.options, selected: setup.selected, empty: setup.empty }
    });
    return kit;
};

const renderModel = (model: string | null, setup: AiModelsSetup) => {
    const form = createTestFormModelFactory().create(buildAiStepForm({ readOnly: false }));
    form.setData({ model }, { dirty: false });
    const kit = createKit(setup);
    renderStepFormField({ form, name: "model", Renderer: AiModelPickerRenderer, kit });
    return { form, kit };
};

describe("AiModelPickerRenderer (R275, QBZ-8, QBZ-89)", () => {
    afterEach(() => {
        cleanup();
    });

    it("passes the label, description, value, options, selected model and placeholder to the picker", () => {
        renderModel("anthropic/claude-balanced", aiModels({ selected: MODEL }));

        const picker = screen.getByTestId("model-picker");
        expect(picker.getAttribute("data-value")).toBe("anthropic/claude-balanced");
        expect(picker.getAttribute("data-selected")).toBe("Claude Balanced");
        expect(picker.getAttribute("data-options")).toBe("anthropic/claude-balanced");
        expect(picker.getAttribute("data-placeholder")).toBe("Search models");
        expect(picker.getAttribute("data-disabled")).toBe("false");
        expect(picker.getAttribute("data-label")).toBe("Model");
        expect(picker.getAttribute("data-description")).toBe("");
        expect(picker.getAttribute("data-icon")).toBe("smart_toy");
        expect(picker.getAttribute("data-clearable")).toBe("false");
        expect(picker.getAttribute("data-required")).toBe("true");
    });

    it("writes the picked id to the field, clears it with null and forwards a search", () => {
        const { form, kit } = renderModel(null, aiModels());

        fireEvent.click(screen.getByText("pick"));
        expect(form.field("model").getValue()).toBe("openai/gpt-fast");

        fireEvent.click(screen.getByText("clear"));
        expect(form.field("model").getValue()).toBeNull();

        fireEvent.click(screen.getByText("search"));
        expect(kit.drawer.searchAiModels).toHaveBeenCalledWith("gpt");
    });

    it("passes a retired model's label and warning through (QBZ-8)", () => {
        const retired = createPickerOption({
            id: "anthropic/gone",
            label: "anthropic/gone (no longer offered)",
            warning:
                "The AI model “anthropic/gone” is no longer offered. Choose another model; until then this step fails when reached."
        });
        renderModel("anthropic/gone", aiModels({ selected: retired }));

        const picker = screen.getByTestId("model-picker");
        expect(picker.getAttribute("data-selected")).toBe("anthropic/gone (no longer offered)");
        expect(picker.getAttribute("data-warning")).toBe(retired.warning);
    });

    it("shows the no-model error under the field when validated", async () => {
        const form = createTestFormModelFactory().create(buildAiStepForm({ readOnly: false }));
        await form.field("model").validate({ force: true });
        renderStepFormField({
            form,
            name: "model",
            Renderer: AiModelPickerRenderer,
            kit: createKit(aiModels())
        });

        expect(screen.getByTestId("model-picker").getAttribute("data-error")).toBe(
            "Choose an AI model."
        );
    });

    it("disables the picker and offers Retry when the list failed (QBZ-89)", () => {
        const { kit } = renderModel(
            "anthropic/claude-balanced",
            aiModels({ failed: true, options: [], selected: MODEL })
        );

        const picker = screen.getByTestId("model-picker");
        expect(picker.getAttribute("data-disabled")).toBe("true");
        expect(picker.getAttribute("data-selected")).toBe("Claude Balanced");
        expect(screen.getByText("Could not load AI models.")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Retry" }));

        expect(kit.drawer.retryOptions).toHaveBeenCalledTimes(1);
    });

    it("disables the picker and explains when the list is empty (QBZ-89)", () => {
        renderModel(null, aiModels({ empty: true, options: [] }));

        expect(screen.getByTestId("model-picker").getAttribute("data-disabled")).toBe("true");
        expect(
            screen.getByText("No AI models are available. Check the AI Power-Ups configuration.")
        ).toBeDefined();
        expect(screen.queryByText("Could not load AI models.")).toBeNull();
    });

    it("shows the hint below the field, after the load error and Retry", () => {
        renderModel("anthropic/claude-balanced", aiModels({ failed: true, selected: MODEL }));

        const picker = screen.getByTestId("model-picker");
        const error = screen.getByText("Could not load AI models.");
        const retry = screen.getByRole("button", { name: "Retry" });
        const hint = screen.getByText("Models available through AI Power-Ups.");
        const after = Node.DOCUMENT_POSITION_FOLLOWING;

        expect(picker.compareDocumentPosition(error) & after).toBeTruthy();
        expect(error.compareDocumentPosition(retry) & after).toBeTruthy();
        expect(retry.compareDocumentPosition(hint) & after).toBeTruthy();
    });

    it("shows no list message while the models load", () => {
        renderModel(null, aiModels({ loading: true, options: [] }));

        expect(screen.queryByText("Could not load AI models.")).toBeNull();
        expect(
            screen.queryByText("No AI models are available. Check the AI Power-Ups configuration.")
        ).toBeNull();
    });
});
