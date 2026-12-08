import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LogOutUseCase } from "@webiny/app-admin/features/security/LogOut/abstractions.js";
import { RecordLockingPresenter } from "./abstractions.js";
import { LogOutUseCaseLockingDecorator } from "./LogOutUseCaseLockingDecorator.js";

const createUseCase = (
    release: () => Promise<void>,
    logOutResult: Awaited<LogOutUseCase.Return> = Result.ok()
) => {
    const calls: string[] = [];
    const container = new Container();

    container.registerInstance(RecordLockingPresenter, {
        release: vi.fn(async () => {
            calls.push("release");
            await release();
        })
    } as unknown as RecordLockingPresenter.Interface);
    container.registerInstance(LogOutUseCase, {
        execute: vi.fn(async () => {
            calls.push("logOut");
            return logOutResult;
        })
    } as unknown as LogOutUseCase.Interface);
    container.registerDecorator(LogOutUseCaseLockingDecorator);

    return { calls, useCase: container.resolve(LogOutUseCase) };
};

describe("LogOutUseCaseLockingDecorator", () => {
    it("should await the release before logging out", async () => {
        const { calls, useCase } = createUseCase(async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            calls.push("released");
        });

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(calls).toEqual(["release", "released", "logOut"]);
    });

    it("should still log out when the release fails", async () => {
        const { calls, useCase } = createUseCase(async () => {
            throw new Error("Unauthorized");
        });

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(calls).toEqual(["release", "logOut"]);
    });

    it("should return the log out's failed Result unchanged", async () => {
        const error = new DomainError({ message: "Sign out failed." });
        const { calls, useCase } = createUseCase(async () => {}, Result.fail(error));

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBe(error);
        expect(calls).toEqual(["release", "logOut"]);
    });
});
