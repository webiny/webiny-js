// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { ActiveReviewWarningPresenter as Abstraction } from "./abstractions.js";
import { ActiveReviewWarningPresenter } from "./ActiveReviewWarningPresenter.js";

const INIT = {
    title: "Review in progress",
    body: "This content has a review in progress. Trashing it cancels the review.",
    reviews: ["Launch article · Step 2 of 3 (Legal)"]
};

const FAILED = "The server did not respond, so nothing was changed. Try again.";

describe("ActiveReviewWarningPresenter", () => {
    let presenter: Abstraction.Interface;

    beforeEach(() => {
        const container = new Container();
        container.register(ActiveReviewWarningPresenter);
        presenter = container.resolve(Abstraction);
    });

    it("starts empty", () => {
        expect(presenter.vm).toEqual({
            title: "",
            body: "",
            reviews: [],
            busy: false,
            error: null
        });
    });

    it("init exposes render-ready texts", () => {
        presenter.init(INIT);

        expect(presenter.vm).toEqual({
            title: "Review in progress",
            body: "This content has a review in progress. Trashing it cancels the review.",
            reviews: [{ text: "Launch article · Step 2 of 3 (Legal)" }],
            busy: false,
            error: null
        });
    });

    it("confirm is busy while the dialog's confirm runs and resolves true when it finishes", async () => {
        presenter.init(INIT);
        let release: () => void = () => undefined;
        const run = async () => {
            await new Promise<void>(resolve => {
                release = resolve;
            });
            return Result.ok();
        };

        const pending = presenter.confirm(run);

        expect(presenter.vm.busy).toBe(true);
        release();
        await expect(pending).resolves.toBe(true);
        expect(presenter.vm.busy).toBe(false);
        expect(presenter.vm.error).toBeNull();
    });

    it("confirm ignores a second call while busy", async () => {
        presenter.init(INIT);
        let calls = 0;
        let release: () => void = () => undefined;
        const run = async () => {
            calls += 1;
            await new Promise<void>(resolve => {
                release = resolve;
            });
            return Result.ok();
        };

        const first = presenter.confirm(run);
        const second = await presenter.confirm(run);

        expect(second).toBe(false);
        expect(calls).toBe(1);
        release();
        await first;
    });

    it("confirm shows the server message of a failure that is not classified", async () => {
        presenter.init(INIT);

        const failed = await presenter.confirm(async () => {
            return Result.fail(
                new DomainError({
                    message: "This content is locked by another review.",
                    code: "Workflows/Review/TargetLocked"
                })
            );
        });

        expect(failed).toBe(false);
        expect(presenter.vm.error).toBe("This content is locked by another review.");
    });

    it("confirm shows an error and resolves false when the dialog's confirm fails, and can be retried", async () => {
        presenter.init(INIT);

        const failed = await presenter.confirm(async () => {
            return Result.fail(new DomainError({ message: "boom" }));
        });

        expect(failed).toBe(false);
        expect(presenter.vm.busy).toBe(false);
        expect(presenter.vm.error).toBe(FAILED);

        const retried = await presenter.confirm(async () => Result.ok());

        expect(retried).toBe(true);
        expect(presenter.vm.error).toBeNull();
    });

    it("dismiss is allowed unless busy", async () => {
        presenter.init(INIT);
        expect(presenter.dismiss()).toBe(true);

        let release: () => void = () => undefined;
        const pending = presenter.confirm(async () => {
            await new Promise<void>(resolve => {
                release = resolve;
            });
            return Result.ok();
        });

        expect(presenter.dismiss()).toBe(false);
        release();
        await pending;
        expect(presenter.dismiss()).toBe(true);
    });

    it("dispose resets all state", async () => {
        presenter.init(INIT);
        await presenter.confirm(async () => Result.fail(new DomainError({ message: "boom" })));

        presenter.dispose();

        expect(presenter.vm).toEqual({
            title: "",
            body: "",
            reviews: [],
            busy: false,
            error: null
        });
    });
});
