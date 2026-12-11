// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";
import { NodeCopyHeader } from "./NodeCopyHeader.js";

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
            <NodeCopyHeader
                copy={{ ...COPY, ...copy }}
                flaggedText={flaggedText}
                nodeId={"n1"}
                copyEditor={{} as unknown as CopyEditorPresenter.Interface}
            />
        </AdminUiProvider>
    );
};

const marks = (): HTMLButtonElement[] => [
    screen.getByRole("button", { name: "Mark as translated" }) as HTMLButtonElement,
    screen.getByRole("button", { name: "Mark as reviewed" }) as HTMLButtonElement
];

describe("NodeCopyHeader", () => {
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

    it("walks in an original without marks (A93)", () => {
        const selectFlagged = vi.fn();
        const copyEditor = { selectFlagged } as unknown as CopyEditorPresenter.Interface;
        render(
            <AdminUiProvider>
                <NodeCopyHeader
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
