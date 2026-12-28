import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { AdminUiProvider } from "@webiny/admin-ui";
import { SidebarProvider } from "@webiny/admin-ui";
import { Sidebar } from "@webiny/admin-ui";
import { NonProductionIndicator } from "~/NonProductionIndicator.js";

// The test runner has no SVG transform.
vi.mock("@webiny/icons/code.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/push_pin.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/push_pin_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/width_full.svg", () => ({ ReactComponent: () => null }));

const notice = {
    label: "Non-production",
    title: "Non-production environment",
    description: 'This project uses the API key of your "dev" environment.',
    learnMoreUrl: "https://webiny.link/non-production-environment"
};

beforeAll(() => {
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    );
});

afterEach(() => {
    cleanup();
});

const setup = (pinned: boolean) => {
    render(
        <AdminUiProvider>
            <SidebarProvider state={{ pinned, expandedSections: [], pinnedItems: [] }}>
                <Sidebar footer={<NonProductionIndicator notice={notice} />}>{null}</Sidebar>
            </SidebarProvider>
        </AdminUiProvider>
    );
};

describe("NonProductionIndicator", () => {
    it("shows the notice in a tooltip on the info icon", async () => {
        setup(true);
        expect(screen.queryByText(notice.title)).toBeNull();

        fireEvent.focus(screen.getByRole("button", { name: "More information" }));

        // Radix renders the content twice, the second time only for screen readers.
        const [title] = await screen.findAllByText(notice.title);
        expect(title).toBeTruthy();
        expect(screen.getAllByText(notice.description).length).toBeGreaterThan(0);
        const [link] = screen.getAllByText("Learn more");
        expect(link.getAttribute("href")).toBe(notice.learnMoreUrl);
    });

    it("shows only the chip in the collapsed sidebar", () => {
        setup(false);

        expect(screen.getByText(notice.label)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "More information" })).toBeNull();
    });
});
