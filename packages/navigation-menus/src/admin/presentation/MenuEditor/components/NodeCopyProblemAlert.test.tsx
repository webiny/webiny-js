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
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";
import { NodeCopyProblemAlert } from "./NodeCopyProblemAlert.js";

afterEach(cleanup);

const COPY: NodeCopyVm = {
    originalTitle: null,
    originalTitleLabel: "",
    originalUsesTypeTitle: null,
    wasText: null,
    canMarkTranslated: false,
    canMarkReviewed: false,
    marksDisabled: false,
    readOnlyReason: null,
    problem: null,
    lockNonTranslatable: false
};

const renderAlert = (copy: Partial<NodeCopyVm>, onPick = vi.fn()) => {
    render(
        <AdminUiProvider>
            <NodeCopyProblemAlert copy={{ ...COPY, ...copy }} onPick={onPick} />
        </AdminUiProvider>
    );
    return onPick;
};

describe("NodeCopyProblemAlert", () => {
    it("renders nothing without a problem", () => {
        renderAlert({});

        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("shows the warning with the pick action and calls onPick", () => {
        const onPick = renderAlert({
            problem: { variant: "warning", text: "Not live.", actionText: "Pick an entry" }
        });

        expect(screen.getByText("Not live.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Pick an entry" }));

        expect(onPick).toHaveBeenCalledTimes(1);
    });

    it("shows the info without an action", () => {
        renderAlert({ problem: { variant: "info", text: "No version yet.", actionText: null } });

        expect(screen.getByText("No version yet.")).toBeTruthy();
        expect(screen.queryByRole("button")).toBeNull();
    });
});
