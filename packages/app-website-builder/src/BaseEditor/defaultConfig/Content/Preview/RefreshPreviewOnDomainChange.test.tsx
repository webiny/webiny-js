import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Editor } from "~/editorSdk/Editor.js";
import { Commands } from "~/BaseEditor/index.js";
import { FakePreviewDomain } from "../__tests__/FakePreviewDomain.js";
import { createSampleFrontendWrapper } from "../__tests__/SampleFrontendProvider.js";
import { SampleFrontendBanner } from "../SampleFrontendBanner.js";
import { NoFrontendConnected } from "./NoFrontendConnected.js";
import { RefreshPreviewOnDomainChange } from "./RefreshPreviewOnDomainChange.js";

const SAMPLE = "https://wb-demo.webiny.com";
const OWN = "http://localhost:3000";

const current = vi.hoisted(() => ({
    editor: undefined as unknown,
    domain: undefined as unknown as FakePreviewDomain
}));
// The editor in context, without `DocumentEditor`'s providers (they load the whole admin).
vi.mock("~/DocumentEditor/index.js", () => ({ useDocumentEditor: () => current.editor }));
vi.mock("@webiny/frontend-settings/exports/admin.js", async () => ({
    // The real token: the presenter injects it, and the test registers the fake preview domain for it.
    PreviewDomainRepository: (
        await import("@webiny/frontend-settings/admin/features/previewDomain/abstractions.js")
    ).PreviewDomainRepository,
    PreviewDomain: (await import("@webiny/frontend-settings/admin/domain/PreviewDomain.js"))
        .PreviewDomain,
    usePreviewDomain: () => current.domain.use(),
    FRONTEND_SETUP_DOCS_URL: "https://webiny.link/wb-frontend",
    ConfigureFrontendButton: () => null
}));
// Vitest doesn't turn SVGs into components.
vi.mock("@webiny/icons/menu_book.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/rocket_launch.svg", () => ({ ReactComponent: () => null }));

const MESSAGE = {
    title: "No frontend detected",
    beforeOrigin: "Nothing is running at",
    origin: OWN,
    afterOrigin: ".",
    docsUrl: "https://webiny.link/wb-frontend"
};

const setup = (settingsDomain: string | null) => {
    const editor = new Editor({
        id: "page",
        properties: {},
        elements: {},
        bindings: {}
    } as any);
    const refreshes = { count: 0 };
    editor.registerCommandHandler(Commands.RefreshPreview, () => {
        refreshes.count++;
    });
    current.editor = editor;
    current.domain = new FakePreviewDomain(settingsDomain);
    return refreshes;
};

// The command bus runs its handlers asynchronously: give a refresh that shouldn't happen its chance.
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));

afterEach(() => {
    cleanup();
});

describe("RefreshPreviewOnDomainChange", () => {
    it("doesn't refresh the preview for the domain it starts with", async () => {
        const refreshes = setup(OWN);

        render(<RefreshPreviewOnDomainChange />);
        await settle();

        expect(refreshes.count).toBe(0);
    });

    it("doesn't refresh when the domain first arrives, since the preview is already loading", async () => {
        const refreshes = setup(null);
        const { rerender } = render(<RefreshPreviewOnDomainChange />);

        // The setting loads: a fresh fake with a domain, as the real hook's state would change.
        current.domain = new FakePreviewDomain(OWN);
        rerender(<RefreshPreviewOnDomainChange />);
        await settle();

        expect(refreshes.count).toBe(0);
    });

    it("refreshes when the domain changes from anywhere, the address bar's menu included", async () => {
        const refreshes = setup(OWN);
        render(<RefreshPreviewOnDomainChange />);

        act(() => {
            current.domain.setPreviewDomain("http://localhost:3001");
        });

        await vi.waitFor(() => expect(refreshes.count).toBe(1));
    });

    it("Load sample frontend switches the preview to the sample and refreshes it once", async () => {
        const refreshes = setup(OWN);
        render(
            <>
                <RefreshPreviewOnDomainChange />
                <NoFrontendConnected message={MESSAGE} onRetry={() => {}} />
            </>,
            { wrapper: createSampleFrontendWrapper(current.domain) }
        );

        act(() => {
            fireEvent.click(screen.getByRole("button", { name: "Load sample frontend" }));
        });

        expect(current.domain.previewDomain).toBe(SAMPLE);
        await vi.waitFor(() => expect(refreshes.count).toBe(1));
        await settle();
        expect(refreshes.count).toBe(1);
    });

    it("Disconnect switches the preview back to the Frontend Domain and refreshes it once", async () => {
        const refreshes = setup(OWN);
        current.domain.setPreviewDomain(SAMPLE);
        render(
            <>
                <RefreshPreviewOnDomainChange />
                <SampleFrontendBanner />
            </>,
            { wrapper: createSampleFrontendWrapper(current.domain) }
        );

        act(() => {
            fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
        });

        expect(current.domain.previewDomain).toBe(OWN);
        await vi.waitFor(() => expect(refreshes.count).toBe(1));
        await settle();
        expect(refreshes.count).toBe(1);
    });
});
