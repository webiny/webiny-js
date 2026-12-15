import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { ModelOptionsPresenterFeature } from "./feature.js";
import type { ModelOptionsPresenter } from "./abstractions.js";

type DescribeResult = Result<unknown, DomainError>;

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

interface ISetup {
    presenter: ModelOptionsPresenter.Interface;
    describe: ReturnType<typeof vi.fn>;
}

const MODELS = {
    models: [
        { modelId: "article", name: "Article" },
        { modelId: "product", name: "Product" }
    ]
};

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const setup = (describe: () => Promise<DescribeResult>): ISetup => {
    const container = new Container();
    const execute = vi.fn(describe);
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute
    } as unknown as DescribeNodeTypeUseCase.Interface);
    ModelOptionsPresenterFeature.register(container);
    const { presenter } = ModelOptionsPresenterFeature.resolve(container);
    return { presenter, describe: execute };
};

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe("ModelOptionsPresenter", () => {
    it("lists the described models", async () => {
        const { presenter, describe } = setup(async () => Result.ok(MODELS));
        expect(presenter.vm).toEqual({ loading: false, models: [], error: null });

        presenter.load();
        expect(presenter.vm.loading).toBe(true);
        await settle();

        expect(describe).toHaveBeenCalledWith("cmsModel");
        expect(presenter.vm).toEqual({ loading: false, models: MODELS.models, error: null });
    });

    it("shows a failed describe's message and no models", async () => {
        const { presenter } = setup(async () =>
            Result.fail(new DomainError({ message: "No access." }))
        );

        presenter.load();
        await settle();

        expect(presenter.vm).toEqual({ loading: false, models: [], error: "No access." });
    });

    it("fails closed on a wrong shape", async () => {
        const { presenter } = setup(async () => Result.ok({ models: "article" }));

        presenter.load();
        await settle();

        expect(presenter.vm).toEqual({ loading: false, models: [], error: null });
    });

    it("drops an answer that arrives after dispose", async () => {
        const answer = deferred<DescribeResult>();
        const { presenter } = setup(() => answer.promise);

        presenter.load();
        presenter.dispose();
        answer.resolve(Result.ok(MODELS));
        await settle();

        expect(presenter.vm).toEqual({ loading: false, models: [], error: null });
    });

    it("keeps only the latest answer", async () => {
        const first = deferred<DescribeResult>();
        const second = deferred<DescribeResult>();
        const answers = [first, second];
        const { presenter } = setup(() => answers.shift()!.promise);

        presenter.load();
        presenter.load();
        second.resolve(Result.ok(MODELS));
        await settle();
        first.resolve(Result.fail(new DomainError({ message: "Old." })));
        await settle();

        expect(presenter.vm).toEqual({ loading: false, models: MODELS.models, error: null });
    });
});
