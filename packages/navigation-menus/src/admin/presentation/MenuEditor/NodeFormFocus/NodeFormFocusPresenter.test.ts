import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { autorun } from "mobx";
import type { MenuEditorPresenter } from "../abstractions.js";
import { NodeFormFocusPresenter } from "./NodeFormFocusPresenter.js";

const createPresenter = () => {
    const acknowledgeOpenedIssues = vi.fn();
    const editor = { acknowledgeOpenedIssues } as unknown as MenuEditorPresenter.Interface;
    return { presenter: new NodeFormFocusPresenter(editor), acknowledgeOpenedIssues };
};

describe("NodeFormFocusPresenter", () => {
    it("holds no request until a rejected write makes one", () => {
        const { presenter } = createPresenter();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);

        presenter.request("contact", 1);

        expect(presenter.focusRequest).toEqual({ target: "contact", token: 1 });
        expect(presenter.focusTried).toBe(false);
    });

    it("shows a request made after the first read to an observer", () => {
        const { presenter } = createPresenter();
        const tokens: Array<number | null> = [];
        const dispose = autorun(() => {
            tokens.push(presenter.focusRequest?.token ?? null);
        });

        presenter.request("contact", 1);
        presenter.focusTaken();
        presenter.focusHandled();
        presenter.request("contact", 2);
        dispose();

        expect(tokens).toEqual([null, 1, null, 2]);
    });

    it("ends the request once the form took the focus and acknowledges the opened issues", () => {
        const { presenter, acknowledgeOpenedIssues } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusTaken();

        presenter.focusHandled();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
        expect(acknowledgeOpenedIssues).toHaveBeenCalledTimes(1);
    });

    it("does nothing on focusHandled without a request", () => {
        const { presenter, acknowledgeOpenedIssues } = createPresenter();

        presenter.focusHandled();

        expect(acknowledgeOpenedIssues).not.toHaveBeenCalled();
    });

    it("keeps an untried request on a click or a focus change", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);

        presenter.focusInterrupted();

        expect(presenter.focusRequest).toEqual({ target: "contact", token: 1 });
    });

    it("ends a tried request on a click or a focus change", () => {
        const { presenter, acknowledgeOpenedIssues } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusTaken();

        presenter.focusInterrupted();

        expect(presenter.focusRequest).toBeNull();
        expect(acknowledgeOpenedIssues).toHaveBeenCalledTimes(1);
    });

    it("marks nothing tried without a request", () => {
        const { presenter } = createPresenter();

        presenter.focusTaken();

        expect(presenter.focusTried).toBe(false);
    });

    it("a new request is untried again", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusTaken();

        presenter.request("news", 2);

        expect(presenter.focusRequest).toEqual({ target: "news", token: 2 });
        expect(presenter.focusTried).toBe(false);
    });

    it("keeps the request while the form shows its node and ends it on another node", () => {
        const { presenter, acknowledgeOpenedIssues } = createPresenter();
        presenter.request("contact", 1);

        presenter.nodeShown("contact");
        expect(presenter.focusRequest).toEqual({ target: "contact", token: 1 });

        presenter.nodeShown("news");
        expect(presenter.focusRequest).toBeNull();
        expect(acknowledgeOpenedIssues).toHaveBeenCalledTimes(1);
    });

    it("ends the request when the form shows no node", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);

        presenter.nodeShown(null);

        expect(presenter.focusRequest).toBeNull();
    });

    it("drops the request on reset without acknowledging", () => {
        const { presenter, acknowledgeOpenedIssues } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusTaken();

        presenter.reset();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
        expect(acknowledgeOpenedIssues).not.toHaveBeenCalled();
    });
});
