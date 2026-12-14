import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { makeAutoObservable } from "mobx";
import type { PreviewConnectionPresenter } from "@webiny/frontend-settings/exports/admin.js";
import { FakePreviewDomain } from "../__tests__/FakePreviewDomain.js";
import { createSampleFrontendWrapper } from "../__tests__/SampleFrontendProvider.js";
import { PreviewStatusOverlay } from "./PreviewStatusOverlay.js";

const current = vi.hoisted(() => ({ domain: undefined as unknown as FakePreviewDomain }));
// The real button checks permissions and opens a dialog; both belong to `frontend-settings`.
vi.mock("@webiny/frontend-settings/exports/admin.js", async () => ({
    // The real token: the presenter injects it, and the test registers the fake preview domain for it.
    PreviewDomainRepository: (
        await import("@webiny/frontend-settings/admin/features/previewDomain/abstractions.js")
    ).PreviewDomainRepository,
    PreviewDomain: (await import("@webiny/frontend-settings/admin/domain/PreviewDomain.js"))
        .PreviewDomain,
    ConfigureFrontendButton: () => <button>Configure Frontend</button>,
    usePreviewDomain: () => current.domain.use(),
    FRONTEND_SETUP_DOCS_URL: "https://webiny.link/wb-frontend"
}));
// Vitest doesn't turn SVGs into components.
vi.mock("@webiny/icons/menu_book.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/rocket_launch.svg", () => ({ ReactComponent: () => null }));

const ORIGIN = "http://localhost:3000";

// The presenter builds the copy for each status; the overlay renders whatever message it gets.
const MESSAGE: PreviewConnectionPresenter.Message = {
    title: "No frontend detected",
    beforeOrigin: "Nothing is running at",
    origin: ORIGIN,
    afterOrigin: ". Start it.",
    docsUrl: "https://webiny.link/wb-frontend"
};

// Stands in for the presenter: the test sets the `vm`, the component renders it.
class FakeConnection implements PreviewConnectionPresenter.Interface {
    vm: PreviewConnectionPresenter.ViewModel = {
        status: "connecting",
        origin: ORIGIN,
        lost: false,
        message: null
    };
    retries = 0;

    constructor() {
        makeAutoObservable(this);
    }

    set(vm: Partial<PreviewConnectionPresenter.ViewModel>): void {
        this.vm = { ...this.vm, ...vm };
    }

    init(): void {}

    load(): void {}

    markConnected(): void {}

    retry(): void {
        this.retries++;
    }

    dispose(): void {}
}

const renderOverlay = (vm: Partial<PreviewConnectionPresenter.ViewModel>, showLoading = true) => {
    current.domain ??= new FakePreviewDomain(ORIGIN);
    const connection = new FakeConnection();
    connection.set(vm);
    const result = render(
        <PreviewStatusOverlay connection={connection} showLoading={showLoading} />,
        { wrapper: createSampleFrontendWrapper(current.domain) }
    );
    return { connection, ...result };
};

afterEach(() => {
    cleanup();
    current.domain = undefined as unknown as FakePreviewDomain;
});

describe("PreviewStatusOverlay", () => {
    it("shows the loader while the preview is connecting", () => {
        renderOverlay({ status: "connecting" });

        expect(screen.getByText("Loading preview...")).toBeTruthy();
        expect(screen.queryByRole("status")).toBeNull();
    });

    it("keeps the loader while the editor is still taking over a connected preview", () => {
        renderOverlay({ status: "connected" });

        expect(screen.getByText("Loading preview...")).toBeTruthy();
    });

    it("shows nothing once the preview is connected and loaded", () => {
        const { container } = renderOverlay({ status: "connected" }, false);

        expect(container.innerHTML).toBe("");
    });

    it("shows the message from the view model, names the origin, and offers the way out", () => {
        renderOverlay({ status: "unreachable", message: MESSAGE });

        const overlay = screen.getByRole("status");
        expect(overlay.getAttribute("aria-live")).toBe("polite");
        expect(overlay.textContent).toContain("No frontend detected");
        expect(overlay.textContent).toContain(`Nothing is running at ${ORIGIN}. Start it.`);

        const docs = screen.getByRole("link", { name: "Read the instructions" });
        expect(docs.getAttribute("href")).toBe("https://webiny.link/wb-frontend");
        expect(docs.getAttribute("target")).toBe("_blank");
        expect(screen.getByRole("button", { name: "Configure Frontend" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Load sample frontend" })).toBeTruthy();
        // The message replaces the loader, even while the editor still waits for the preview.
        expect(screen.queryByText("Loading preview...")).toBeNull();
    });

    it("retries through the presenter", () => {
        const { connection } = renderOverlay({ status: "unreachable", message: MESSAGE });

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(connection.retries).toBe(1);
    });

    it("clears the message on its own when the frontend connects late", () => {
        const { connection } = renderOverlay({ status: "unresponsive", message: MESSAGE }, false);
        expect(screen.getByRole("status")).toBeTruthy();

        act(() => {
            connection.set({ status: "connected", message: null });
        });

        expect(screen.queryByRole("status")).toBeNull();
    });

    it("doesn't offer the sample frontend when the sample is the frontend that failed", () => {
        current.domain = new FakePreviewDomain(ORIGIN);
        current.domain.setPreviewDomain("https://wb-demo.webiny.com");
        renderOverlay({ status: "unreachable", message: MESSAGE });

        expect(screen.getByRole("status")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Load sample frontend" })).toBeNull();
        expect(screen.queryByText(/The sample frontend lets you/)).toBeNull();
    });

    it("explains what the sample frontend can't do next to the offer", () => {
        renderOverlay({ status: "unreachable", message: MESSAGE });

        expect(screen.getByText(/The sample frontend lets you/)).toBeTruthy();
    });
});
