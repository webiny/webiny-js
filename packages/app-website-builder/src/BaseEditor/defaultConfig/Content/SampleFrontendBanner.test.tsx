import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FakePreviewDomain } from "./__tests__/FakePreviewDomain.js";
import { createSampleFrontendWrapper } from "./__tests__/SampleFrontendProvider.js";
import { SampleFrontendBanner } from "./SampleFrontendBanner.js";

const SAMPLE = "https://wb-demo.webiny.com";
const OWN = "http://localhost:3000";

const current = vi.hoisted(() => ({ domain: undefined as unknown as FakePreviewDomain }));
vi.mock("@webiny/frontend-settings/exports/admin.js", async () => ({
    // The real token: the presenter injects it, and the test registers the fake preview domain for it.
    PreviewDomainRepository: (
        await import("@webiny/frontend-settings/admin/features/previewDomain/abstractions.js")
    ).PreviewDomainRepository,
    PreviewDomain: (await import("@webiny/frontend-settings/admin/domain/PreviewDomain.js"))
        .PreviewDomain,
    usePreviewDomain: () => current.domain.use(),
    FRONTEND_SETUP_DOCS_URL: "https://webiny.link/wb-frontend"
}));

const renderBanner = (settingsDomain: string | null, override?: string) => {
    current.domain = new FakePreviewDomain(settingsDomain);
    if (override) {
        current.domain.setPreviewDomain(override);
    }
    return render(<SampleFrontendBanner />, {
        wrapper: createSampleFrontendWrapper(current.domain)
    });
};

afterEach(() => {
    cleanup();
});

describe("SampleFrontendBanner", () => {
    it("shows nothing while the preview loads from the user's own frontend", () => {
        const { container } = renderBanner(OWN);

        expect(container.innerHTML).toBe("");
    });

    it("shows nothing while the Frontend Domain setting is still loading", () => {
        const { container } = renderBanner(null);

        expect(container.innerHTML).toBe("");
    });

    it("says the preview is on the sample, takes room from the preview, and links to the docs", () => {
        const { container } = renderBanner(OWN, SAMPLE);

        expect(screen.getByText(/sample frontend/)).toBeTruthy();
        expect(container.querySelector('[data-affects-preview="height"]')).toBeTruthy();

        const learnMore = screen.getByRole("link", { name: "Learn more" });
        expect(learnMore.getAttribute("href")).toBe("https://webiny.link/wb-frontend");
        expect(learnMore.getAttribute("target")).toBe("_blank");
    });

    it("disconnects by removing the override, which goes back to the Frontend Domain setting", () => {
        const { container } = renderBanner(OWN, SAMPLE);

        act(() => {
            fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
        });

        expect(current.domain.override).toBeNull();
        expect(current.domain.previewDomain).toBe(OWN);
        expect(container.innerHTML).toBe("");
    });

    it("offers Disconnect while the setting is loading, since the sample is an override", () => {
        renderBanner(null, SAMPLE);

        expect(screen.getByRole("button", { name: "Disconnect" })).toBeTruthy();
    });

    it("hides Disconnect when the Frontend Domain setting itself is the sample", () => {
        renderBanner(SAMPLE);

        expect(screen.getByText(/sample frontend/)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Disconnect" })).toBeNull();
    });
});
