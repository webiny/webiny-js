// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { createEditorOptions } from "~/admin/editor/testing/createEditorOptions.js";
import { StepFormKit } from "~/admin/editor/testing/stepFormKit.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";
import { renderStepFormField } from "~/admin/editor/testing/renderStepFormField.js";
import { buildPeopleStepForm } from "../buildPeopleStepForm.js";
import { TransportCheckboxesRenderer } from "./TransportCheckboxesRenderer.js";

const HINT =
    "In-app notifications are always sent. Who gets notified is set automatically from the step.";

const createForm = (notifications: string[]) => {
    const form = createTestFormModelFactory().create(buildPeopleStepForm());
    form.setData({ notifications }, { dirty: false });
    return form;
};

interface TransportsSetup {
    loading: boolean;
    failed: boolean;
    options: NotificationTransport[];
}

const transports = (overrides: Partial<TransportsSetup> = {}): TransportsSetup => {
    return {
        loading: false,
        failed: false,
        options: [
            { id: "e-mail", title: "E-mail", description: "Sends an e-mail" },
            { id: "slack", title: "Slack", description: null }
        ],
        ...overrides
    };
};

const renderTransports = (form: ReturnType<typeof createForm>, setup: TransportsSetup) => {
    const kit = new StepFormKit();
    let status: "loading" | "ready" | "failed" = "ready";
    if (setup.loading) {
        status = "loading";
    }
    if (setup.failed) {
        status = "failed";
    }
    kit.editorOptions.setVm(createEditorOptions({ transports: { status, items: setup.options } }));
    const view = renderStepFormField({
        form,
        name: "notifications",
        Renderer: TransportCheckboxesRenderer,
        kit
    });
    return { ...view, kit };
};

describe("TransportCheckboxesRenderer (R272, D151)", () => {
    afterEach(() => {
        cleanup();
    });

    it("lists one checkbox per transport, with the description under the title", () => {
        renderTransports(createForm(["e-mail"]), transports());

        const email = screen.getByRole("checkbox", { name: "E-mailSends an e-mail" });
        const slack = screen.getByRole("checkbox", { name: "Slack" });
        expect(email.getAttribute("aria-checked")).toBe("true");
        expect(slack.getAttribute("aria-checked")).toBe("false");
        expect(screen.getByText(HINT)).toBeDefined();
    });

    it("ticks a transport and keeps the ids it does not list", () => {
        const form = createForm(["legacy-sms"]);
        renderTransports(form, transports());

        fireEvent.click(screen.getByRole("checkbox", { name: "Slack" }));

        expect(form.field("notifications").getValue()).toEqual(["legacy-sms", "slack"]);
    });

    it("unticks only the clicked transport", () => {
        const form = createForm(["legacy-sms", "e-mail", "slack"]);
        renderTransports(form, transports());

        fireEvent.click(screen.getByRole("checkbox", { name: "E-mailSends an e-mail" }));

        expect(form.field("notifications").getValue()).toEqual(["legacy-sms", "slack"]);
    });

    it("never shows an id the list does not contain", () => {
        renderTransports(createForm(["legacy-sms"]), transports());

        expect(screen.queryByText("legacy-sms")).toBeNull();
        expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    });

    it("says only in-app notifications exist when there are no transports, and keeps the hint", () => {
        renderTransports(createForm([]), transports({ options: [] }));

        expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
        expect(
            screen.getByText(
                "Only in-app notifications are available. No other channels are configured."
            )
        ).toBeDefined();
        expect(screen.getByText(HINT)).toBeDefined();
    });

    it("does not claim there are no transports while the list loads", () => {
        renderTransports(createForm([]), transports({ options: [], loading: true }));

        expect(
            screen.queryByText(
                "Only in-app notifications are available. No other channels are configured."
            )
        ).toBeNull();
        expect(screen.getByText(HINT)).toBeDefined();
    });

    it("shows the options failure with Try again", () => {
        const { kit } = renderTransports(createForm([]), transports({ options: [], failed: true }));

        expect(screen.getByText("Could not load the step options.")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(kit.drawer.retryOptions).toHaveBeenCalledTimes(1);
    });

    it("wraps a long transport title and description inside the drawer", () => {
        renderTransports(createForm([]), transports());

        const label = screen.getByText("E-mail");
        expect(label.classList.contains("whitespace-normal")).toBe(true);
        expect(label.classList.contains("min-w-0")).toBe(true);
        expect(label.classList.contains("break-words")).toBe(true);
    });

    it("shows the description on its own line under the title, like a tool", () => {
        renderTransports(createForm([]), transports());

        const title = screen.getByText("E-mail");
        const description = screen.getByText("Sends an e-mail");
        expect(description).not.toBe(title);
        expect(description.parentElement).toBe(title.parentElement);
        expect(title.parentElement?.textContent).toBe("E-mailSends an e-mail");
    });

    it("starts the section with a separator", () => {
        const { container } = renderTransports(createForm([]), transports());

        expect(container.querySelector("[role='none'], hr, [data-orientation]")).not.toBeNull();
    });
});
