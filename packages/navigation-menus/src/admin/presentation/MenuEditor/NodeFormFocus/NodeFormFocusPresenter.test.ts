import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { autorun } from "mobx";
import { NodeFormFocusPresenter } from "./NodeFormFocusPresenter.js";

const createPresenter = () => ({ presenter: new NodeFormFocusPresenter() });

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
        presenter.focusAttempted();
        presenter.focusHandled();
        presenter.request("contact", 2);
        dispose();

        expect(tokens).toEqual([null, 1, null, 2]);
    });

    it("ends the request once the form took the focus", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusAttempted();
        expect(presenter.focusTried).toBe(true);

        presenter.focusHandled();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
    });

    it("does nothing on focusHandled without a request", () => {
        const { presenter } = createPresenter();

        presenter.focusHandled();

        expect(presenter.focusRequest).toBeNull();
    });

    it("keeps an untried request on a click or a focus change", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);

        presenter.focusInterrupted();

        expect(presenter.focusRequest).toEqual({ target: "contact", token: 1 });
    });

    it("ends a tried request on a click or a focus change", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusAttempted();

        presenter.focusInterrupted();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
    });

    it("marks nothing tried without a request", () => {
        const { presenter } = createPresenter();

        presenter.focusAttempted();

        expect(presenter.focusTried).toBe(false);
    });

    it("a new request is untried again", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusAttempted();

        presenter.request("news", 2);

        expect(presenter.focusRequest).toEqual({ target: "news", token: 2 });
        expect(presenter.focusTried).toBe(false);
    });

    it("keeps the request while the form shows its node and ends it on another node", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusAttempted();

        presenter.nodeShown("contact");
        expect(presenter.focusRequest).toEqual({ target: "contact", token: 1 });

        presenter.nodeShown("news");
        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
    });

    it("ends the request when the form shows no node", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);

        presenter.nodeShown(null);

        expect(presenter.focusRequest).toBeNull();
    });

    it("drops the request on reset", () => {
        const { presenter } = createPresenter();
        presenter.request("contact", 1);
        presenter.focusAttempted();

        presenter.reset();

        expect(presenter.focusRequest).toBeNull();
        expect(presenter.focusTried).toBe(false);
        presenter.focusInterrupted();
        expect(presenter.focusRequest).toBeNull();
    });
});
