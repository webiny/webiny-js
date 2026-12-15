// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createDrawerSetup } from "~/admin/editor/testing/drawerPresenterKit.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorOptions } from "~/admin/editor/testing/createEditorOptions.js";
import { StepFormKit } from "~/admin/editor/testing/stepFormKit.js";
import type { AutomationCardVm } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";
import { renderStepFormField } from "~/admin/editor/testing/renderStepFormField.js";
import { buildAutomationStepForm } from "../buildAutomationStepForm.js";
import { AutomationCardsRenderer } from "./AutomationCardsRenderer.js";

interface AutomationsSetup {
    loading: boolean;
    failed: boolean;
    options: AutomationCardVm[];
    emptyText: string;
    warning: string | null;
    settingsWarning: string | null;
}

const automations = (overrides: Partial<AutomationsSetup> = {}): AutomationsSetup => {
    return {
        loading: false,
        failed: false,
        options: [
            { id: "send-webhook", name: "Send webhook", description: "Sends the review to a URL." },
            { id: "post-to-slack", name: "Post to Slack", description: null }
        ],
        emptyText: "No automations are available for this model.",
        warning: null,
        settingsWarning: null,
        ...overrides
    };
};

// The list state comes from the options presenter, the cards and warnings from the drawer.
const createKit = (setup: AutomationsSetup): StepFormKit => {
    const kit = new StepFormKit();
    let status: "loading" | "ready" | "failed" = "ready";
    if (setup.loading) {
        status = "loading";
    }
    if (setup.failed) {
        status = "failed";
    }
    kit.editorOptions.setVm(createEditorOptions({ automations: { status, items: [] } }));
    kit.drawer.setVm({
        automations: {
            cards: setup.options,
            emptyText: setup.emptyText,
            warning: setup.warning,
            settingsWarning: setup.settingsWarning
        }
    });
    return kit;
};

const renderCards = (automationId: string | null, setup: AutomationsSetup) => {
    const form = createTestFormModelFactory().create(
        buildAutomationStepForm({ definition: createWebhookAutomation() })
    );
    form.setData({ automationId }, { dirty: false });
    const kit = createKit(setup);
    renderStepFormField({ form, name: "automationId", Renderer: AutomationCardsRenderer, kit });
    return { form, kit };
};

describe("AutomationCardsRenderer (R274)", () => {
    afterEach(() => {
        cleanup();
    });

    it("lists the automations as radio cards with name and description, the stored one selected", () => {
        renderCards("send-webhook", automations());

        const webhook = screen.getByRole("radio", { name: /Send webhook/ });
        const slack = screen.getByRole("radio", { name: /Post to Slack/ });
        expect(webhook.getAttribute("aria-checked")).toBe("true");
        expect(slack.getAttribute("aria-checked")).toBe("false");
        expect(screen.getByText("Sends the review to a URL.")).toBeDefined();
        expect(screen.getByText("Automation")).toBeDefined();
    });

    it("names the radio group by the Automation label", () => {
        renderCards("send-webhook", automations());

        expect(screen.getByRole("radiogroup", { name: /^Automation/ })).toBeDefined();
    });

    it("asks the options to select instead of changing the field (the presenter decides, QBZ-14)", () => {
        const { form, kit } = renderCards("send-webhook", automations());

        fireEvent.click(screen.getByRole("radio", { name: /Post to Slack/ }));

        expect(kit.drawer.selectAutomation).toHaveBeenCalledWith("post-to-slack");
        expect(form.field("automationId").getValue()).toBe("send-webhook");
    });

    it("moves the focus with the arrow keys without selecting (manual activation)", async () => {
        const { kit } = renderCards("send-webhook", automations());
        const webhook = screen.getByRole("radio", { name: /Send webhook/ });
        const slack = screen.getByRole("radio", { name: /Post to Slack/ });
        webhook.focus();

        fireEvent.keyDown(webhook, { key: "ArrowDown" });
        await waitFor(() => {
            expect(document.activeElement).toBe(slack);
        });
        fireEvent.keyUp(slack, { key: "ArrowDown" });

        expect(kit.drawer.selectAutomation).not.toHaveBeenCalled();
    });

    it("selects the focused card on Enter and the presenter asks before switching away from settings", async () => {
        const step = createAutomationStep({
            id: "step-1",
            config: { automationId: "send-webhook", settings: { url: "https://x.test" } }
        });
        const { presenter, container } = createDrawerSetup([step]);
        presenter.open("step-1");
        const form = createTestFormModelFactory().create(
            buildAutomationStepForm({ definition: createWebhookAutomation() })
        );
        form.setData({ automationId: "send-webhook" }, { dirty: false });
        renderStepFormField({
            form,
            name: "automationId",
            Renderer: AutomationCardsRenderer,
            container
        });
        const webhook = screen.getByRole("radio", { name: /Send webhook/ });
        const slack = screen.getByRole("radio", { name: /Post to Slack/ });
        webhook.focus();

        fireEvent.keyDown(webhook, { key: "ArrowDown" });
        await waitFor(() => {
            expect(document.activeElement).toBe(slack);
        });
        fireEvent.keyUp(slack, { key: "ArrowDown" });
        expect(presenter.vm.switchConfirmation).toBeNull();

        fireEvent.keyDown(slack, { key: "Enter" });

        expect(presenter.vm.switchConfirmation).not.toBeNull();
    });

    it("shows the reason when no automation covers the model", () => {
        renderCards(null, automations({ options: [] }));

        expect(screen.queryAllByRole("radio")).toHaveLength(0);
        expect(screen.getByText("No automations are available for this model.")).toBeDefined();
    });

    it("shows the missing-automation and stale-settings warnings", () => {
        renderCards(
            "gone",
            automations({
                warning: "The automation “gone” no longer exists.",
                settingsWarning: "Saved settings no longer validate: URL is required."
            })
        );

        expect(screen.getByText("The automation “gone” no longer exists.")).toBeDefined();
        expect(
            screen.getByText("Saved settings no longer validate: URL is required.")
        ).toBeDefined();
    });

    it("shows only the label while the list loads", () => {
        renderCards(null, automations({ options: [], loading: true }));

        expect(screen.getByText("Automation")).toBeDefined();
        expect(screen.queryByText("No automations are available for this model.")).toBeNull();
    });

    it("shows the options failure with Try again", () => {
        const { kit } = renderCards(null, automations({ options: [], failed: true }));

        expect(screen.getByText("Could not load the step options.")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(kit.drawer.retryOptions).toHaveBeenCalledTimes(1);
    });

    it("shows a server error on the automation field", () => {
        const form = createTestFormModelFactory().create(
            buildAutomationStepForm({ definition: createWebhookAutomation() })
        );
        form.field("automationId").setValidation({
            isValid: false,
            message: "The automation is not available for this model."
        });
        renderStepFormField({
            form,
            name: "automationId",
            Renderer: AutomationCardsRenderer,
            kit: createKit(automations())
        });

        expect(screen.getByText("The automation is not available for this model.")).toBeDefined();
    });

    it("wraps a long automation name and description inside the drawer", () => {
        renderCards("send-webhook", automations());

        const description = screen.getByText("Sends the review to a URL.");
        const label = description.parentElement as HTMLElement;
        expect(description.classList.contains("break-words")).toBe(true);
        expect(label.classList.contains("whitespace-normal")).toBe(true);
        expect(label.classList.contains("min-w-0")).toBe(true);
    });
});
