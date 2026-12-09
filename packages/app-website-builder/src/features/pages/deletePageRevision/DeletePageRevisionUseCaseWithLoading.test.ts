import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { loadingActions } from "~/constants.js";
import { PageActionCancelledError } from "~/domain/Page/errors.js";
import { WbPageLoadingRepository } from "~/features/pages/shared/abstractions.js";
import { DeletePageRevisionRepository } from "./abstractions.js";
import { DeletePageRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeletePageRevisionUseCase } from "./DeletePageRevisionUseCase.js";
import { DeletePageRevisionUseCaseWithLoading } from "./DeletePageRevisionUseCaseWithLoading.js";

type UseCaseResult = Awaited<UseCaseAbstraction.Return>;

describe("DeletePageRevisionUseCase result", () => {
    it("returns an ok Result after the repository deleted the revision", async () => {
        const repository = { execute: vi.fn(async () => Result.ok()) };
        const container = new Container();
        container.registerInstance(DeletePageRevisionRepository, repository);
        container.register(DeletePageRevisionUseCase);

        const result = await container.resolve(UseCaseAbstraction).execute({ id: "page-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(repository.execute).toHaveBeenCalledTimes(1);
    });
});

describe("DeletePageRevisionUseCaseWithLoading", () => {
    function setup(decorateeResult: UseCaseResult) {
        const decoratee = { execute: vi.fn(async () => decorateeResult) };
        const loading = {
            runCallBack: vi.fn((promise: Promise<unknown>, _action: string) => promise)
        };
        const container = new Container();
        container.registerInstance(WbPageLoadingRepository, loading as never);
        container.registerInstance(UseCaseAbstraction, decoratee);
        container.registerDecorator(DeletePageRevisionUseCaseWithLoading);

        return { decoratee, loading, useCase: container.resolve(UseCaseAbstraction) };
    }

    it("runs the delete under the delete loading action and returns its Result", async () => {
        const { loading, useCase } = setup(Result.ok());

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isOk()).toBe(true);
        expect(loading.runCallBack.mock.calls[0][1]).toBe(loadingActions.delete);
    });

    it("passes a cancelled Result of the decoratee through (the warning was dismissed)", async () => {
        const { useCase } = setup(Result.fail(new PageActionCancelledError()));

        const result = await useCase.execute({ id: "page-1#0002" });

        expect(result.isFail()).toBe(true);
        expect(result.error?.is("WebsiteBuilder/Page/ActionCancelled")).toBe(true);
    });
});
