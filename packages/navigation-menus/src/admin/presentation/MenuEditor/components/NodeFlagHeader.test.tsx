// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";
import { NodeFlagHeader } from "./NodeFlagHeader.js";

vi.mock("@webiny/icons/arrow_upward.svg", () => ({
    ReactComponent: () => <svg data-testid={"arrow_upward"} />
}));
vi.mock("@webiny/icons/arrow_downward.svg", () => ({
    ReactComponent: () => <svg data-testid={"arrow_downward"} />
}));

afterEach(cleanup);

const COPY: NodeCopyVm = {
    originalTitle: null,
    originalTitleLabel: "",
    originalUsesTypeTitle: null,
    wasText: null,
    canMarkTranslated: true,
    canMarkReviewed: true,
    marksDisabled: false,
    readOnlyReason: null,
    problem: null,
    lockNonTranslatable: false
};

const renderHeader = (copy: Partial<NodeCopyVm>, flaggedText = ""): void => {
    render(
        <AdminUiProvider>
            <NodeFlagHeader
                copy={{ ...COPY, ...copy }}
                flaggedText={flaggedText}
                nodeId={"n1"}
                copyEditor={{} as unknown as CopyEditorPresenter.Interface}
            />
        </AdminUiProvider>
    );
};

const marks = (): HTMLButtonElement[] => [
    screen.getByRole<HTMLButtonElement>("button", { name: "Mark as translated" }),
    screen.getByRole<HTMLButtonElement>("button", { name: "Mark as reviewed" })
];

describe("NodeFlagHeader", () => {
    it("disables the marks with the read-only reason", () => {
        renderHeader({ marksDisabled: true, readOnlyReason: "No permission." });

        expect(marks().every(button => button.disabled)).toBe(true);
        expect(screen.getAllByText("No permission.").length).toBe(2);
    });

    it("disables the marks without a reason while saving", () => {
        renderHeader({ marksDisabled: true });

        expect(marks().every(button => button.disabled)).toBe(true);
        expect(screen.queryByText("No permission.")).toBeNull();
    });

    it("walks with the up and down arrows", () => {
        renderHeader({}, "Node 1 of 2 flagged");

        const previous = screen.getByRole("button", { name: "Previous flagged node" });
        const next = screen.getByRole("button", { name: "Next flagged node" });
        expect(previous.querySelector("[data-testid='arrow_upward']")).not.toBeNull();
        expect(next.querySelector("[data-testid='arrow_downward']")).not.toBeNull();
    });

    it("walks in an original without marks", () => {
        const selectFlagged = vi.fn();
        const copyEditor = { selectFlagged } as unknown as CopyEditorPresenter.Interface;
        render(
            <AdminUiProvider>
                <NodeFlagHeader
                    copy={null}
                    flaggedText={"Node 1 of 1 flagged"}
                    nodeId={"n1"}
                    copyEditor={copyEditor}
                />
            </AdminUiProvider>
        );

        expect(screen.getByText("Node 1 of 1 flagged")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Next flagged node" }));
        fireEvent.click(screen.getByRole("button", { name: "Previous flagged node" }));
        expect(selectFlagged).toHaveBeenNthCalledWith(1, "next");
        expect(selectFlagged).toHaveBeenNthCalledWith(2, "previous");
        expect(screen.queryByRole("button", { name: "Mark as translated" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Mark as reviewed" })).toBeNull();
    });
});
