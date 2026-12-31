import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LexicalLinkForm } from "~/components/LexicalEditor/LexicalLinkForm.js";

// An SVG import has no `ReactComponent` in tests, and the icon button wouldn't render without it.
vi.mock("@webiny/icons/open_in_new.svg", () => ({ ReactComponent: () => <svg /> }));

const emptyLink = { url: "", target: null, alt: null };
const newLink = { url: "https://", target: null, alt: null };

const REQUIRED = "Value is required.";
const INVALID = "Value must be a valid URL.";

const onSave = vi.fn();
const removeLink = vi.fn();

const form = (linkData: typeof emptyLink | typeof newLink) => (
    <LexicalLinkForm linkData={linkData} onSave={onSave} removeLink={removeLink} />
);

const getInput = () => screen.getByPlaceholderText<HTMLInputElement>("Enter link");
const type = (value: string) => fireEvent.change(getInput(), { target: { value } });
const clickSave = () => fireEvent.click(screen.getByText("Save"));

// Validation is async, so an unwanted error only shows after a few ticks.
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 50)));

const blur = async () => {
    fireEvent.blur(getInput());
    await settle();
};

/**
 * Opens the form with its data arriving after it mounts, and the input losing focus to the editor in
 * between. That's how the editor opens it for a link that's already in the content.
 */
const openNewLink = async () => {
    const { rerender } = render(form(emptyLink));
    await blur();
    rerender(form(newLink));
    await waitFor(() => expect(getInput().value).toBe("https://"));
    await settle();
};

describe("LexicalLinkForm", () => {
    beforeEach(() => {
        vi.spyOn(window, "open").mockReturnValue(null);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        onSave.mockReset();
        removeLink.mockReset();
    });

    it("shows no error when it opens", async () => {
        await openNewLink();

        expect(screen.queryByText(REQUIRED)).toBeNull();
        expect(screen.queryByText(INVALID)).toBeNull();
    });

    // An error that shows or hides on blur moves "Save" between mouse down and mouse up, and the
    // browser then doesn't fire a click.
    it.each(["https://www.webiny.com", "https://", ""])(
        "doesn't change its layout when the input with the value '%s' loses focus",
        async value => {
            await openNewLink();
            type(value);
            await settle();
            const before = document.body.textContent;

            await blur();

            expect(document.body.textContent).toBe(before);
            expect(screen.queryByText(REQUIRED)).toBeNull();
            expect(screen.queryByText(INVALID)).toBeNull();
        }
    );

    it("saves a valid URL", async () => {
        await openNewLink();
        type("https://www.webiny.com");
        clickSave();

        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
        expect(onSave.mock.calls[0][0]).toMatchObject({ url: "https://www.webiny.com" });
    });

    it("saves a valid URL on Enter", async () => {
        await openNewLink();
        type("https://www.webiny.com");
        fireEvent.keyDown(getInput(), { key: "Enter" });

        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    });

    it.each([
        ["", REQUIRED],
        ["https://", INVALID]
    ])("doesn't save '%s', and saves once it's corrected", async (value, message) => {
        await openNewLink();
        type(value);
        clickSave();
        await screen.findByText(message);
        expect(onSave).not.toHaveBeenCalled();

        // The error is gone while typing, before the input loses focus.
        type("https://www.webiny.com");
        await waitFor(() => expect(screen.queryByText(message)).toBeNull());

        clickSave();
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    });

    it("doesn't show the previous link's error after moving straight to another link", async () => {
        const { rerender } = render(form({ ...newLink, url: "/first" }));
        type("");
        clickSave();
        await screen.findByText(REQUIRED);

        rerender(form({ ...newLink, url: "/second" }));
        await waitFor(() => expect(getInput().value).toBe("/second"));
        expect(screen.queryByText(REQUIRED)).toBeNull();
    });

    it("opens only a valid URL with the open icon, and clears the error once it's corrected", async () => {
        await openNewLink();
        const openIcon = getInput().parentElement!.querySelector("button")!;

        fireEvent.click(openIcon);
        await screen.findByText(INVALID);
        expect(window.open).not.toHaveBeenCalled();

        type("https://www.webiny.com");
        await waitFor(() => expect(screen.queryByText(INVALID)).toBeNull());

        fireEvent.click(openIcon);
        await waitFor(() =>
            expect(window.open).toHaveBeenCalledWith("https://www.webiny.com", "_blank")
        );
    });

    // The browser clicks a focused button on Enter, unless the key press is prevented.
    it.each([
        ["Cancel", true],
        ["Remove link", false]
    ])("doesn't save on Enter on '%s'", async (text, isNewLink) => {
        const link = { ...newLink, url: "https://www.webiny.com" };
        render(
            <LexicalLinkForm
                linkData={link}
                onSave={onSave}
                removeLink={removeLink}
                isNewLink={isNewLink}
            />
        );

        const isClicked = fireEvent.keyDown(screen.getByText(text), { key: "Enter" });
        await settle();

        expect(isClicked).toBe(true);
        expect(onSave).not.toHaveBeenCalled();
    });

    it("offers to cancel a new link, and to remove an existing one", () => {
        const props = { linkData: newLink, onSave, removeLink };
        const { rerender } = render(<LexicalLinkForm {...props} isNewLink />);
        expect(screen.queryByText("Remove link")).toBeNull();
        fireEvent.click(screen.getByText("Cancel"));
        expect(removeLink).toHaveBeenCalledTimes(1);

        rerender(<LexicalLinkForm {...props} />);
        expect(screen.queryByText("Cancel")).toBeNull();
        fireEvent.click(screen.getByText("Remove link"));
        expect(removeLink).toHaveBeenCalledTimes(2);
    });
});
