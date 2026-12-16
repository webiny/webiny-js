import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { MenuSlugCheck } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { IdentifierCheck } from "./IdentifierCheck.js";

type CheckResult = Result<MenuSlugCheck, DomainError>;

const AVAILABLE: MenuSlugCheck = { available: true, takenByTitle: null };

const setup = (check?: (slug: string, groupId?: string) => Promise<CheckResult>) => {
    const execute = vi.fn(check ?? (async () => Result.ok(AVAILABLE)));
    const identifierCheck = new IdentifierCheck({
        execute
    } as unknown as CheckMenuSlugUseCase.Interface);
    return { execute, identifierCheck };
};

describe("IdentifierCheck", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("checks once, 300 ms after the last edit", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.set("mai");
        await vi.advanceTimersByTimeAsync(200);
        identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(299);
        expect(execute).not.toHaveBeenCalled();
        expect(identifierCheck.state).toEqual({ kind: "checking" });

        await vi.advanceTimersByTimeAsync(1);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith("main");
        expect(identifierCheck.state).toEqual({ kind: "available" });
        expect(identifierCheck.available).toBe(true);
    });

    it("drops an older answer", async () => {
        const resolvers: Array<(check: MenuSlugCheck) => void> = [];
        const { identifierCheck } = setup(
            () => new Promise<CheckResult>(res => resolvers.push(check => res(Result.ok(check))))
        );
        identifierCheck.set("first");
        await vi.advanceTimersByTimeAsync(300);
        identifierCheck.set("second");
        await vi.advanceTimersByTimeAsync(300);

        resolvers[1](AVAILABLE);
        await vi.advanceTimersByTimeAsync(0);
        resolvers[0]({ available: false, takenByTitle: "Other" });
        await vi.advanceTimersByTimeAsync(0);

        expect(identifierCheck.value).toBe("second");
        expect(identifierCheck.state).toEqual({ kind: "available" });
    });

    it("reports taken with the other menu's title and failures as error", async () => {
        const taken = setup(async () => Result.ok({ available: false, takenByTitle: "Main" }));
        taken.identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(300);
        expect(taken.identifierCheck.state).toEqual({ kind: "taken", takenByTitle: "Main" });
        expect(taken.identifierCheck.available).toBe(false);

        const failed = setup(async () => Result.fail(new DomainError({ message: "Down" })));
        failed.identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(300);
        expect(failed.identifierCheck.state).toEqual({ kind: "error", message: "Down" });
    });

    it("makes no request for a missing or invalid identifier", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.set("");
        expect(identifierCheck.state).toEqual({ kind: "missing" });
        identifierCheck.set("Not Valid!");
        expect(identifierCheck.state).toEqual({ kind: "invalid" });
        await vi.advanceTimersByTimeAsync(1000);
        expect(execute).not.toHaveBeenCalled();
    });

    it("shows current, without a request, for the group's own slug", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.reset("main", "main", "g1");
        expect(identifierCheck.state).toEqual({ kind: "current" });
        await vi.advanceTimersByTimeAsync(1000);
        expect(execute).not.toHaveBeenCalled();

        identifierCheck.set("other");
        identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(1000);
        expect(execute).not.toHaveBeenCalled();
        expect(identifierCheck.state).toEqual({ kind: "current" });
    });

    it("passes the group id of the last reset to every check", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.reset("main", "main", "g1");
        identifierCheck.set("other");
        await vi.advanceTimersByTimeAsync(300);
        expect(execute).toHaveBeenLastCalledWith("other", "g1");

        identifierCheck.reset("", null, "g2");
        identifierCheck.set("another");
        await vi.advanceTimersByTimeAsync(300);
        expect(execute).toHaveBeenLastCalledWith("another", "g2");
    });

    it("recheck runs at once", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(300);
        expect(execute).toHaveBeenCalledTimes(1);

        identifierCheck.recheck();
        expect(identifierCheck.state).toEqual({ kind: "checking" });
        await vi.advanceTimersByTimeAsync(0);

        expect(execute).toHaveBeenCalledTimes(2);
        expect(identifierCheck.state).toEqual({ kind: "available" });
    });

    it("dispose cancels the timer", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.set("main");
        identifierCheck.dispose();
        await vi.advanceTimersByTimeAsync(1000);
        expect(execute).not.toHaveBeenCalled();
    });

    it("drops an answer that arrives after dispose", async () => {
        const resolvers: Array<(check: MenuSlugCheck) => void> = [];
        const { identifierCheck } = setup(
            () => new Promise<CheckResult>(res => resolvers.push(check => res(Result.ok(check))))
        );
        identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(300);

        identifierCheck.dispose();
        resolvers[0](AVAILABLE);
        await vi.advanceTimersByTimeAsync(0);

        expect(identifierCheck.state).toEqual({ kind: "checking" });
    });

    it("drops an answer that arrives after a reset", async () => {
        const resolvers: Array<(check: MenuSlugCheck) => void> = [];
        const { identifierCheck } = setup(
            () => new Promise<CheckResult>(res => resolvers.push(check => res(Result.ok(check))))
        );
        identifierCheck.set("main");
        await vi.advanceTimersByTimeAsync(300);

        identifierCheck.reset("header", null, null);
        resolvers[0]({ available: false, takenByTitle: "Main" });
        await vi.advanceTimersByTimeAsync(0);

        expect(identifierCheck.value).toBe("header");
        expect(identifierCheck.state).toEqual({ kind: "checking" });
    });

    it("makes no request and starts no timer for an edit after dispose", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.dispose();

        identifierCheck.set("main");
        identifierCheck.followTitle("Main menu");
        await vi.advanceTimersByTimeAsync(1000);

        expect(vi.getTimerCount()).toBe(0);
        expect(execute).not.toHaveBeenCalled();
    });

    it("recheck cancels a pending debounce and checks once", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.set("main");

        identifierCheck.recheck();
        await vi.advanceTimersByTimeAsync(1000);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it("recheck makes no request for the current or an invalid value", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.reset("main", "main", "g1");
        identifierCheck.recheck();
        identifierCheck.set("Not Valid!");
        identifierCheck.recheck();
        await vi.advanceTimersByTimeAsync(1000);

        expect(execute).not.toHaveBeenCalled();
        expect(identifierCheck.state).toEqual({ kind: "invalid" });
    });

    it("follows the title until the identifier is edited", async () => {
        const { execute, identifierCheck } = setup();
        identifierCheck.followTitle("Main Menu");
        expect(identifierCheck.value).toBe("main-menu");
        expect(identifierCheck.edited).toBe(false);

        identifierCheck.set("custom");
        expect(identifierCheck.edited).toBe(true);
        identifierCheck.followTitle("Another");
        expect(identifierCheck.value).toBe("custom");

        await vi.advanceTimersByTimeAsync(300);
        expect(execute).toHaveBeenCalledTimes(1);

        identifierCheck.reset("", null, null);
        expect(identifierCheck.edited).toBe(false);
        expect(identifierCheck.value).toBe("");
    });
});
