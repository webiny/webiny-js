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
import { waitFor } from "@testing-library/react";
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
    return screen.getByRole("button", { name: "Non-production" });
};

describe("NonProductionIndicator", () => {
    it("opens the popover on click and closes it on a second click", () => {
        const button = setup(true);
        expect(screen.queryByText(notice.title)).toBeNull();

        fireEvent.click(button);
        expect(screen.getByText(notice.title)).toBeTruthy();
        expect(screen.getByText(notice.description)).toBeTruthy();
        const link = screen.getByText("Learn more");
        expect(link.getAttribute("href")).toBe(notice.learnMoreUrl);

        fireEvent.click(button);
        expect(screen.queryByText(notice.title)).toBeNull();
    });

    it("is a native button in the tab order", () => {
        const button = setup(true);

        // The browser turns Enter and Space on a native button into a click.
        expect(button.tagName).toBe("BUTTON");
        expect(button.tabIndex).toBe(0);
    });

    it("closes with Escape", () => {
        fireEvent.click(setup(true));

        fireEvent.keyDown(document.body, { key: "Escape" });
        expect(screen.queryByText(notice.title)).toBeNull();
    });

    it("opens when the mouse is on the info icon and closes when it leaves", async () => {
        setup(true);
        const icon = screen.getByText("More information");

        fireEvent.mouseEnter(icon.parentElement!);
        await screen.findByText(notice.title);

        fireEvent.mouseLeave(icon.parentElement!);
        await waitFor(() => expect(screen.queryByText(notice.title)).toBeNull());
    });

    it("stays open after a click when hovering opened it", async () => {
        const button = setup(true);
        const icon = screen.getByText("More information");
        fireEvent.mouseEnter(icon.parentElement!);
        await screen.findByText(notice.title);

        fireEvent.click(button);
        fireEvent.mouseLeave(icon.parentElement!);
        await new Promise(resolve => setTimeout(resolve, 300));

        expect(screen.getByText(notice.title)).toBeTruthy();
    });

    it("expands the collapsed rail instead of opening the popover", () => {
        const button = setup(false);
        expect(button.textContent).toBe("Non-production");
        expect(screen.queryByText("More information")).toBeNull();

        fireEvent.click(button);
        expect(screen.queryByText(notice.title)).toBeNull();
        expect(screen.getByText("More information")).toBeTruthy();
    });
});
