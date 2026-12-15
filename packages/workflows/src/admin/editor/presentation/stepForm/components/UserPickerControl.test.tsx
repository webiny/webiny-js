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
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createReferenceOptionsVm } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { createUserOptions } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { FakeReferenceOptionsPresenter } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { WORKFLOW_PICKER_STUB_SEARCH } from "~/admin/editor/testing/workflowPickerStub.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { Container } from "@webiny/di";
import type { IReferenceOptionsViewModel } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { UserPickerControl } from "./UserPickerControl.js";
import type { UserPickerControlProps } from "./UserPickerControl.js";

vi.mock("~/admin/components/picker/WorkflowPicker.js", async () => {
    const stub = await import("~/admin/editor/testing/workflowPickerStub.js");
    return { WorkflowPicker: stub.WorkflowPickerStub };
});

const IVAN = createWorkflowUserSummary({
    id: "user-1",
    displayName: "Ivan Horvat",
    teamIds: ["team-1"]
});
const ANA = createWorkflowUserSummary({
    id: "user-2",
    displayName: "Ana Kovač",
    teamIds: ["team-2"]
});
const TEAM_NAMES = new Map([
    ["team-1", "Legal"],
    ["team-2", "Marketing"]
]);

const createProps = (overrides: Partial<UserPickerControlProps> = {}): UserPickerControlProps => {
    return {
        label: "Requester is",
        placeholder: "Search users",
        anyLabel: "Anyone",
        value: null,
        teamNames: TEAM_NAMES,
        disabled: false,
        error: null,
        onChange: vi.fn(),
        ...overrides
    };
};

// Renders the control over a fake reference presenter that lists IVAN and ANA, adjusted by `vm`.
const renderControl = (
    props: Partial<UserPickerControlProps> = {},
    vm: Partial<IReferenceOptionsViewModel> = {}
): FakeReferenceOptionsPresenter => {
    const referenceOptions = new FakeReferenceOptionsPresenter();
    const users = createUserOptions({ items: [IVAN, ANA] });
    referenceOptions.setVm(createReferenceOptionsVm({ users, ...vm }));
    const container = new Container();
    container.registerInstance(ReferenceOptionsPresenter, referenceOptions);
    renderWithContainer(<UserPickerControl {...createProps(props)} />, container);
    return referenceOptions;
};

const getPicker = () => {
    return screen.getByTestId("picker-Requester is");
};

const getOptionDetails = (): PickerOption[] => {
    return JSON.parse(getPicker().getAttribute("data-option-details") ?? "[]");
};

describe("UserPickerControl (R307, R315)", () => {
    afterEach(() => {
        cleanup();
    });

    it("passes the label, description, placeholder, clear row, required marker, disabled flag and error to the picker", () => {
        renderControl({
            description: "Who asks.",
            required: true,
            disabled: true,
            error: "Pick someone."
        });

        const picker = getPicker();
        expect(picker.getAttribute("data-label")).toBe("Requester is");
        expect(picker.getAttribute("data-description")).toBe("Who asks.");
        expect(picker.getAttribute("data-placeholder")).toBe("Search users");
        expect(picker.getAttribute("data-any-label")).toBe("Anyone");
        expect(picker.getAttribute("data-required")).toBe("true");
        expect(picker.getAttribute("data-disabled")).toBe("true");
        expect(picker.getAttribute("data-error")).toBe("Pick someone.");
    });

    it("lists the users without an icon and with their team names as the sub line", () => {
        renderControl();

        const details = getOptionDetails();

        expect(details.map(option => option.label)).toEqual(["Ivan Horvat", "Ana Kovač"]);
        expect(details.map(option => option.description)).toEqual(["Legal", "Marketing"]);
        expect(details.map(option => option.icon)).toEqual([null, null]);
    });

    it("shows a saved user the search results contain", () => {
        renderControl({ value: "user-2" });

        expect(getPicker().getAttribute("data-value")).toBe("user-2");
        expect(getPicker().getAttribute("data-selected")).toBe("Ana Kovač");
    });

    it("shows a saved user beyond the first results through the known users", () => {
        const users = createUserOptions({ items: [IVAN], selected: [ANA] });
        renderControl({ value: "user-2" }, { users });

        expect(getPicker().getAttribute("data-selected")).toBe("Ana Kovač");
    });

    it("shows a saved user resolved by id from the references", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-7", label: "Maja Kos" })]
        });
        renderControl({ value: "user-7" }, { references });

        expect(getPicker().getAttribute("data-selected")).toBe("Maja Kos");
    });

    it("shows a deleted user as muted Deleted user with the person_off icon", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-9", label: "Deleted user", state: "deleted" })]
        });
        renderControl({ value: "user-9" }, { references });

        const picker = getPicker();
        expect(picker.getAttribute("data-selected")).toBe("Deleted user");
        expect(picker.getAttribute("data-selected-muted")).toBe("true");
        expect(picker.getAttribute("data-selected-icon")).toBe("person_off");
    });

    it("shows the neutral Searching label for an unresolved id while resolving or after a failure", () => {
        renderControl({ value: "user-8" }, { referencesStatus: { loading: true, failed: false } });

        expect(getPicker().getAttribute("data-selected")).toBe("Searching…");
        expect(getPicker().getAttribute("data-selected-muted")).toBe("true");

        cleanup();
        renderControl({ value: "user-8" }, { referencesStatus: { loading: false, failed: true } });

        expect(getPicker().getAttribute("data-selected")).toBe("Searching…");
    });

    it("hands an id nobody knows to the picker with no selected option (it shows Unknown item)", () => {
        renderControl({ value: "user-8" });

        expect(getPicker().getAttribute("data-value")).toBe("user-8");
        expect(getPicker().getAttribute("data-selected")).toBe("");
    });

    it("forwards a search to the reference presenter", () => {
        const { searchUsers } = renderControl({}, { users: createUserOptions({ items: [IVAN] }) });

        fireEvent.click(screen.getByRole("button", { name: "Requester is: search" }));

        expect(searchUsers).toHaveBeenCalledWith(WORKFLOW_PICKER_STUB_SEARCH);
    });

    it("reports the picked id and null for the clear row", () => {
        const onChange = vi.fn();
        renderControl({ onChange });

        fireEvent.click(screen.getByRole("button", { name: "Requester is: choose Ana Kovač" }));
        fireEvent.click(screen.getByRole("button", { name: "Requester is: clear" }));

        expect(onChange).toHaveBeenNthCalledWith(1, "user-2");
        expect(onChange).toHaveBeenNthCalledWith(2, null);
    });

    it("shows the options failure with Try again in place of the picker", () => {
        const { retryUsers } = renderControl({}, { users: createUserOptions({ failed: true }) });

        expect(screen.queryByTestId("picker-Requester is")).toBeNull();
        expect(screen.getByText("Could not load the step options.")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(retryUsers).toHaveBeenCalledTimes(1);
    });

    it("keeps the field error under the options failure", () => {
        const users = createUserOptions({ failed: true });
        renderControl({ error: "Pick someone." }, { users });

        expect(screen.getByText("Could not load the step options.")).toBeDefined();
        expect(screen.getByText("Pick someone.")).toBeDefined();
    });
});
