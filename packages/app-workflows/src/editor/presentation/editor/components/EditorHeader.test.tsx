import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { WorkflowHeaderVm } from "~/editor/presentation/editor/abstractions.js";
import { renderWithAdminUi } from "~/review/testing/renderWithAdminUi.js";
import { createWorkflowHeaderVm } from "~/editor/testing/createEditorViewModel.js";
import { EditorHeader } from "./EditorHeader.js";
import type { EditorHeaderProps } from "./EditorHeader.js";

const createProps = (overrides: Partial<WorkflowHeaderVm> = {}): EditorHeaderProps => {
    return {
        header: createWorkflowHeaderVm(overrides),
        onNameChange: vi.fn(),
        onSave: vi.fn(),
        onDelete: vi.fn()
    };
};

describe("EditorHeader", () => {
    it("shows the name and the applies-to line", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        expect(screen.getByText("Article review")).toBeTruthy();
        expect(
            screen.getByText(
                "Applies to Article (Headless CMS) · Created by Ada Lovelace on 17.10.2026"
            )
        ).toBeTruthy();
    });

    it("gives the applies-to line a title with the full text for hover", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        const line = "Applies to Article (Headless CMS) · Created by Ada Lovelace on 17.10.2026";
        expect(screen.getByText(line).getAttribute("title")).toBe(line);
    });

    it("does not show the changes note: it sits below the add button", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        expect(screen.queryByText(/Changes apply to new review requests/)).toBeNull();
        const actions = document.querySelector('[data-role="header-actions"]') as HTMLElement;
        expect(actions.querySelector('[aria-label="More actions"]')).toBeNull();
        expect(actions.querySelector('[aria-label="Delete workflow"]')).toBeTruthy();
    });

    it("indents the applies-to line like the title so both share one left edge", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        const line = screen.getByText(
            "Applies to Article (Headless CMS) · Created by Ada Lovelace on 17.10.2026"
        );
        expect(line.className).toContain("px-sm-extra");
    });

    it("shows the Unsaved changes tag only while dirty", () => {
        const { unmount } = renderWithAdminUi(<EditorHeader {...createProps({ dirty: false })} />);
        expect(screen.queryByText("Unsaved changes")).toBeNull();
        unmount();

        renderWithAdminUi(<EditorHeader {...createProps({ dirty: true })} />);
        expect(screen.getByText("Unsaved changes")).toBeTruthy();
    });

    it("commits an edited name from the editable title", () => {
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        fireEvent.click(screen.getByText("Article review"));
        const input = screen.getByDisplayValue("Article review");
        fireEvent.change(input, { target: { value: "New name" } });
        fireEvent.keyDown(input, { key: "Enter" });

        expect(props.onNameChange).toHaveBeenCalledWith("New name");
    });

    it("starts editing and keeps the input open after a single real click on the title", async () => {
        const user = userEvent.setup();
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        await user.click(screen.getByText("Article review"));

        const input = screen.getByDisplayValue("Article review");
        expect(document.activeElement).toBe(input);
        expect(props.onNameChange).not.toHaveBeenCalled();
    });

    it("starts editing from a single click anywhere on the focusable title trigger", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        fireEvent.click(screen.getByRole("button", { name: "Workflow name" }));

        expect(screen.getByDisplayValue("Article review")).toBeTruthy();
    });

    it("shows the Unsaved changes tag next to the title, outside the header actions", () => {
        renderWithAdminUi(<EditorHeader {...createProps({ dirty: true })} />);

        const tag = screen.getByText("Unsaved changes");
        const title = screen.getByRole("button", { name: "Workflow name" });
        const actions = document.querySelector('[data-role="header-actions"]') as HTMLElement;
        const row = document.querySelector('[data-role="title-row"]') as HTMLElement;
        expect(row.contains(tag)).toBe(true);
        expect(row.contains(title)).toBe(true);
        expect(actions.contains(tag)).toBe(false);
    });

    it("lays the row out itself: the name block grows, the actions and the tag never shrink", () => {
        renderWithAdminUi(<EditorHeader {...createProps({ dirty: true })} />);

        const actions = document.querySelector('[data-role="header-actions"]') as HTMLElement;
        const tag = screen.getByText("Unsaved changes");
        const block = (document.querySelector('[data-role="title-row"]') as HTMLElement)
            .parentElement as HTMLElement;
        const line = screen.getByText(
            "Applies to Article (Headless CMS) · Created by Ada Lovelace on 17.10.2026"
        );
        expect(actions.className).toContain("shrink-0");
        expect(tag.closest(".shrink-0")).toBeTruthy();
        expect(block.className).toContain("grow");
        expect(block.className).toContain("min-w-0");
        expect(block.contains(actions)).toBe(false);
        expect(line.className).toContain("truncate");
        expect(line.getAttribute("title")).toBe(line.textContent);
        // The actions are no children of the header: they share the title column's row.
        expect(actions.parentElement).toBe(block.parentElement);
    });

    it("reaches the title with the keyboard and opens the input with Enter or F2", () => {
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        const trigger = screen.getByRole("button", { name: "Workflow name" });
        expect(trigger.getAttribute("tabindex")).toBe("0");
        trigger.focus();
        expect(document.activeElement).toBe(trigger);

        fireEvent.keyDown(trigger, { key: "Enter" });
        const input = screen.getByDisplayValue("Article review");
        fireEvent.change(input, { target: { value: "Keyboard name" } });
        fireEvent.keyDown(input, { key: "Enter" });

        expect(props.onNameChange).toHaveBeenCalledWith("Keyboard name");
        expect(screen.queryByDisplayValue("Keyboard name")).toBeNull();

        fireEvent.keyDown(screen.getByRole("button", { name: "Workflow name" }), { key: "F2" });
        expect(screen.getByDisplayValue("Article review")).toBeTruthy();
    });

    it("shows a muted placeholder for an empty name and opens the input from it", () => {
        const props = createProps({ name: "" });
        renderWithAdminUi(<EditorHeader {...props} />);

        const placeholder = screen.getByText("Untitled workflow");

        fireEvent.click(placeholder);
        expect(screen.getByDisplayValue("")).toBeTruthy();
    });

    it("shows the name error below the title", () => {
        const props = createProps({ name: "Draft", nameError: "Enter a workflow name." });
        renderWithAdminUi(<EditorHeader {...props} />);

        const error = screen.getByText("Enter a workflow name.");
        const title = screen.getByRole("button", { name: "Workflow name" });
        expect(
            title.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        expect(screen.queryByText("Enter a workflow name.", { selector: "div" })).not.toBeNull();
    });

    it("shows no icon on the Save button", () => {
        renderWithAdminUi(<EditorHeader {...createProps()} />);

        expect(screen.getByRole("button", { name: "Save" }).querySelector("svg")).toBeNull();
    });

    it("deletes through the visible Delete workflow icon button", () => {
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        fireEvent.click(screen.getByRole("button", { name: "Delete workflow" }));

        expect(props.onDelete).toHaveBeenCalledTimes(1);
    });

    it("disables the Delete workflow icon button for a draft that was never saved", () => {
        const props = createProps({ canDelete: false });
        renderWithAdminUi(<EditorHeader {...props} />);

        fireEvent.click(screen.getByRole("button", { name: "Delete workflow" }));

        expect(props.onDelete).not.toHaveBeenCalled();
    });

    it("saves on click when Save is enabled", () => {
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(props.onSave).toHaveBeenCalledTimes(1);
    });

    it("disables Save when nothing can be saved", () => {
        const props = createProps({ canSave: false });
        renderWithAdminUi(<EditorHeader {...props} />);

        const save = screen.getByRole("button", { name: "Save" });
        expect(save.getAttribute("aria-disabled")).toBe("true");
        fireEvent.click(save);
        expect(props.onSave).not.toHaveBeenCalled();
    });

    it("shows Saving… and disables Save while saving", () => {
        renderWithAdminUi(<EditorHeader {...createProps({ saving: true, canSave: true })} />);

        const saving = screen.getByRole("button", { name: "Saving…" });
        expect(saving.getAttribute("aria-disabled")).toBe("true");
        expect(saving.textContent).toContain("Saving…");
        expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    });

    it("deletes through the Delete workflow button", () => {
        const props = createProps();
        renderWithAdminUi(<EditorHeader {...props} />);

        fireEvent.click(screen.getByRole("button", { name: "Delete workflow" }));

        expect(props.onDelete).toHaveBeenCalledTimes(1);
    });

    it("disables Delete workflow for a draft that was never saved", () => {
        const props = createProps({ canDelete: false });
        renderWithAdminUi(<EditorHeader {...props} />);

        const button = screen.getByRole("button", { name: "Delete workflow" });

        expect(button.getAttribute("aria-disabled")).toBe("true");
        fireEvent.click(button);
        expect(props.onDelete).not.toHaveBeenCalled();
    });

    it("does not enter name editing while saving", () => {
        renderWithAdminUi(<EditorHeader {...createProps({ saving: true })} />);

        fireEvent.click(screen.getByText("Article review"));

        expect(screen.queryByDisplayValue("Article review")).toBeNull();
    });
});
