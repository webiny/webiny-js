import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { DescribeNodeTypeGateway } from "./abstractions/index.js";
import { DescribeNodeTypeRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { DescribeNodeTypeUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DescribeNodeTypeRepository } from "./DescribeNodeTypeRepository.js";
import { DescribeNodeTypeUseCase } from "./DescribeNodeTypeUseCase.js";

interface IFakeGateway extends DescribeNodeTypeGateway.Interface {
    execute: ReturnType<typeof vi.fn> & DescribeNodeTypeGateway.Interface["execute"];
}

interface IDeferred {
    promise: Promise<unknown>;
    resolve: (value: unknown) => void;
}

const createGateway = (execute: IFakeGateway["execute"]): IFakeGateway => {
    return { execute };
};

const createRepository = (gateway: IFakeGateway): RepositoryAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(DescribeNodeTypeGateway, gateway);
    container.register(DescribeNodeTypeRepository).inSingletonScope();
    return container.resolve(RepositoryAbstraction);
};

const deferred = (): IDeferred => {
    let resolve: (value: unknown) => void = () => undefined;
    const promise = new Promise<unknown>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const description = { fields: [], maxLimit: 100 };

describe("DescribeNodeTypeRepository", () => {
    it("calls the gateway once for the same type and input", async () => {
        const execute = vi.fn().mockResolvedValue(description);
        const repository = createRepository(createGateway(execute));

        const first = await repository.execute("cmsEntryList", { modelId: "article" });
        const second = await repository.execute("cmsEntryList", { modelId: "article" });

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith("cmsEntryList", { modelId: "article" });
        expect(first.value).toEqual(description);
        expect(second.value).toEqual(description);
    });

    it("calls the gateway again for a different input or type", async () => {
        const execute = vi.fn().mockResolvedValue(description);
        const repository = createRepository(createGateway(execute));

        await repository.execute("cmsEntryList", { modelId: "article" });
        await repository.execute("cmsEntryList", { modelId: "product" });
        await repository.execute("cmsModel");
        await repository.execute("cmsModel");

        expect(execute).toHaveBeenCalledTimes(3);
    });

    it("fails with the gateway's code and does not keep the failure", async () => {
        const execute = vi
            .fn()
            .mockRejectedValueOnce(
                new GatewayError({
                    code: "NavigationMenusCms/Model/NotFound",
                    message: "Model not found.",
                    data: { modelId: "article" }
                })
            )
            .mockResolvedValue(description);
        const repository = createRepository(createGateway(execute));

        const first = await repository.execute("cmsEntryList", { modelId: "article" });
        const second = await repository.execute("cmsEntryList", { modelId: "article" });

        expect(first.isFail()).toBe(true);
        expect(first.error).toBeInstanceOf(DomainError);
        expect(first.error.is("NavigationMenusCms/Model/NotFound")).toBe(true);
        expect(first.error.data).toEqual({ modelId: "article" });
        expect(second.isOk()).toBe(true);
        expect(second.value).toEqual(description);
        expect(execute).toHaveBeenCalledTimes(2);
    });

    it("shares one pending call between concurrent calls with the same key", async () => {
        const pending = deferred();
        const execute = vi.fn().mockReturnValue(pending.promise);
        const repository = createRepository(createGateway(execute));

        const first = repository.execute("cmsModel");
        const second = repository.execute("cmsModel");
        pending.resolve(description);

        expect((await first).value).toEqual(description);
        expect((await second).value).toEqual(description);
        expect(execute).toHaveBeenCalledTimes(1);
    });

    describe("editor scope", () => {
        const createRoot = (gateway: IFakeGateway): Container => {
            const root = new Container();
            root.registerInstance(DescribeNodeTypeGateway, gateway);
            root.register(DescribeNodeTypeUseCase);
            return root;
        };

        const createEditor = (root: Container): Container => {
            const child = root.createChildContainer();
            MenuEditorPresenterFeature.register(child);
            return child;
        };

        it("shares the cache between resolves in one editor container", async () => {
            const execute = vi.fn().mockResolvedValue(description);
            const editor = createEditor(createRoot(createGateway(execute)));

            const first = await editor.resolve(UseCaseAbstraction).execute("cmsModel");
            const second = await editor.resolve(UseCaseAbstraction).execute("cmsModel");

            expect(first.value).toEqual(description);
            expect(second.value).toEqual(description);
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it("starts a new cache in a new editor container", async () => {
            const execute = vi.fn().mockResolvedValue(description);
            const root = createRoot(createGateway(execute));

            await createEditor(root).resolve(UseCaseAbstraction).execute("cmsModel");
            await createEditor(root).resolve(UseCaseAbstraction).execute("cmsModel");

            expect(execute).toHaveBeenCalledTimes(2);
        });
    });
});
