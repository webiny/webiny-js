// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { useEditorHotkeys } from "./useEditorHotkeys.js";

interface IPresenterOptions {
    active?: boolean;
    reviewActive?: boolean;
    dialog?: boolean;
    settingsOpen?: boolean;
    copiesOpen?: boolean;
    saving?: boolean;
}

const createPresenter = (options: IPresenterOptions = {}) => {
    const selectFlagged = vi.fn();
    const presenter = {
        vm: {
            dialog: options.dialog ? { type: "stale" } : null,
            savingText: options.saving ? "Saving…" : null
        },
        build: { vm: { detailsOpen: false } },
        revisions: { vm: { open: false } },
        menuSettings: { vm: { open: options.settingsOpen ?? false } },
        languageCopies: { vm: { open: options.copiesOpen ?? false } },
        copyEditor: {
            vm: {
                active: options.active ?? true,
                reviewActive: options.reviewActive ?? true
            },
            selectFlagged
        },
        save: vi.fn()
    };
    return { presenter: presenter as unknown as MenuEditorPresenter.Interface, selectFlagged };
};

interface IHostProps {
    presenter: MenuEditorPresenter.Interface;
}

const Host = ({ presenter }: IHostProps) => {
    useEditorHotkeys({ presenter });
    return (
        <div>
            <input data-testid={"field"} />
            <div role={"dialog"}>
                <button data-testid={"in-dialog"} />
            </div>
            <div role={"menu"}>
                <button data-testid={"in-menu"} />
            </div>
            <button data-testid={"combobox"} role={"combobox"} />
            <div role={"listbox"}>
                <div data-testid={"option"} role={"option"} />
            </div>
            <button data-testid={"plain"} />
        </div>
    );
};

afterEach(cleanup);

const press = (
    target: Element,
    key: string,
    modifiers: KeyboardEventInit = {},
    prevent = false
): void => {
    const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...modifiers
    });
    if (prevent) {
        document.addEventListener("keydown", e => e.preventDefault(), { once: true });
    }
    act(() => {
        target.dispatchEvent(event);
    });
};

const setup = (options: IPresenterOptions = {}) => {
    const created = createPresenter(options);
    const view = render(<Host presenter={created.presenter} />);
    return { ...created, target: (id: string) => view.getByTestId(id) };
};

describe("useEditorHotkeys: J", () => {
    it("selects the next flagged node", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "j");
        press(target("plain"), "J");

        expect(selectFlagged).toHaveBeenCalledTimes(2);
        expect(selectFlagged).toHaveBeenCalledWith("next");
    });

    it("selects the previous flagged node on Shift+J", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "J", { shiftKey: true });
        press(target("plain"), "j", { shiftKey: true });

        expect(selectFlagged).toHaveBeenCalledTimes(2);
        expect(selectFlagged).toHaveBeenCalledWith("previous");
        expect(selectFlagged).not.toHaveBeenCalledWith("next");
    });

    it("selects the previous flagged node on Shift+J of a non-Latin layout", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "О", { code: "KeyJ", shiftKey: true });

        expect(selectFlagged).toHaveBeenCalledWith("previous");
    });

    it("ignores Ctrl, Meta and Alt, with or without Shift", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "j", { ctrlKey: true });
        press(target("plain"), "j", { metaKey: true });
        press(target("plain"), "j", { altKey: true });
        press(target("plain"), "j", { ctrlKey: true, shiftKey: true });
        press(target("plain"), "j", { metaKey: true, shiftKey: true });
        press(target("plain"), "j", { altKey: true, shiftKey: true });

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores Shift+J typed into an input", () => {
        const { selectFlagged, target } = setup();

        press(target("field"), "J", { shiftKey: true });

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores a key typed into an input", () => {
        const { selectFlagged, target } = setup();

        press(target("field"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores a key inside a dialog or a menu", () => {
        const { selectFlagged, target } = setup();

        press(target("in-dialog"), "j");
        press(target("in-menu"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores a key on a combobox or inside a listbox", () => {
        const { selectFlagged, target } = setup();

        press(target("combobox"), "j");
        press(target("option"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores a key another handler prevented", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "j", {}, true);

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores the key while the editor shows a dialog", () => {
        const { selectFlagged, target } = setup({ dialog: true });

        press(target("plain"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("selects the next flagged node from the J key of a non-Latin layout", () => {
        const { selectFlagged, target } = setup();

        press(target("plain"), "о", { code: "KeyJ" });

        expect(selectFlagged).toHaveBeenCalledWith("next");
    });

    it("ignores the key while the menu settings drawer is open", () => {
        const { selectFlagged, target } = setup({ settingsOpen: true });

        press(target("plain"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("ignores the key while the language copies drawer is open", () => {
        const { selectFlagged, target } = setup({ copiesOpen: true });

        press(target("plain"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("walks in an original too", () => {
        const { selectFlagged, target } = setup({ active: false });

        press(target("plain"), "j");
        press(target("plain"), "J", { shiftKey: true });

        expect(selectFlagged).toHaveBeenNthCalledWith(1, "next");
        expect(selectFlagged).toHaveBeenNthCalledWith(2, "previous");
    });

    it("ignores the key outside review mode, such as in a revision view", () => {
        const { selectFlagged, target } = setup({ active: false, reviewActive: false });

        press(target("plain"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });
});

describe("useEditorHotkeys: while saving", () => {
    it("Shift+J does nothing", () => {
        const { selectFlagged, target } = setup({ saving: true });

        press(target("plain"), "J", { shiftKey: true });

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("J does nothing", () => {
        const { selectFlagged, target } = setup({ saving: true });

        press(target("plain"), "j");

        expect(selectFlagged).not.toHaveBeenCalled();
    });

    it("the save key is prevented and starts no second save, also with the settings drawer open", () => {
        const { presenter, target } = setup({ saving: true, settingsOpen: true });
        const event = new KeyboardEvent("keydown", {
            key: "s",
            ctrlKey: true,
            bubbles: true,
            cancelable: true
        });

        act(() => {
            target("plain").dispatchEvent(event);
        });

        expect(event.defaultPrevented).toBe(true);
        expect(presenter.save).not.toHaveBeenCalled();
    });

    it("the save key pressed inside the open language copies drawer starts no second save", () => {
        const { presenter, target } = setup({ saving: true, copiesOpen: true });
        const event = new KeyboardEvent("keydown", {
            key: "s",
            ctrlKey: true,
            bubbles: true,
            cancelable: true
        });

        act(() => {
            target("in-dialog").dispatchEvent(event);
        });

        expect(event.defaultPrevented).toBe(true);
        expect(presenter.save).not.toHaveBeenCalled();
    });
});
