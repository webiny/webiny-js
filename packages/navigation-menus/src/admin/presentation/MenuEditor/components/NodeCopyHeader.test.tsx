// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import type { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";
import { NodeCopyHeader } from "./NodeCopyHeader.js";

vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));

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
    flaggedText: "",
    problem: null,
    lockNonTranslatable: false
};

const renderHeader = (copy: Partial<NodeCopyVm>): void => {
    render(
        <AdminUiProvider>
            <NodeCopyHeader
                copy={{ ...COPY, ...copy }}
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
});
