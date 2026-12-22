/**
 * @vitest-environment jsdom
 */
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CompositionProvider } from "@webiny/react-composition";
import { ContentEntryFormContent } from "./ContentEntryFormContent.js";

const NoNotice = () => null;

const SplitPaneDecorator = ContentEntryFormContent.createDecorator(Original => {
    return function SplitPane(props) {
        return (
            <div data-testid={"split-pane"}>
                <Original {...props} />
            </div>
        );
    };
});

const renderContent = (notice: React.ReactNode, decorators: React.ReactNode = null) => {
    const form = <div data-testid={"form"} />;

    return render(
        <CompositionProvider>
            {decorators}
            <ContentEntryFormContent width={"1020px"} notice={notice}>
                {form}
            </ContentEntryFormContent>
        </CompositionProvider>
    );
};

const findNoticeSlot = () => {
    const card = screen.getByTestId("form").parentElement as HTMLElement;
    return card.previousElementSibling as HTMLElement;
};

describe("ContentEntryFormContent", () => {
    afterEach(() => {
        cleanup();
    });

    it("shows a notice above the form, at the form's width", () => {
        const notice = <div role={"alert"}>{"Older revision"}</div>;
        renderContent(notice);

        const slot = findNoticeSlot();
        const alert = screen.getByRole("alert");
        const inSlot = slot.contains(alert);

        expect(inSlot).toBe(true);
        expect(slot.style.width).toBe("1020px");
    });

    it("leaves the slot empty when the notice has nothing to show", () => {
        const notice = <NoNotice />;
        renderContent(notice);

        const slot = findNoticeSlot();
        const isEmpty = slot.matches(":empty");

        expect(isEmpty).toBe(true);
        expect(slot.className).toContain("empty:hidden");
    });

    it("leaves the slot empty when no notice is given", () => {
        renderContent(undefined);

        const slot = findNoticeSlot();
        const isEmpty = slot.matches(":empty");

        expect(isEmpty).toBe(true);
    });

    it("keeps the notice inside whatever a decorator wraps around the form", () => {
        const notice = <div role={"alert"}>{"Older revision"}</div>;
        const decorators = <SplitPaneDecorator />;
        renderContent(notice, decorators);

        const pane = screen.getByTestId("split-pane");
        const alert = screen.getByRole("alert");
        const inPane = pane.contains(alert);

        expect(inPane).toBe(true);
    });
});
