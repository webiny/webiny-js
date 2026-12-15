import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/admin/domain/FolderDto.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { ListFolderOptionsGateway } from "./abstractions/index.js";
import { ListFolderOptionsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { ListFolderOptionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListFolderOptionsRepository } from "./ListFolderOptionsRepository.js";
import { ListFolderOptionsUseCase } from "./ListFolderOptionsUseCase.js";

interface IFakeGateway extends ListFolderOptionsGateway.Interface {
    execute: ReturnType<typeof vi.fn> & ListFolderOptionsGateway.Interface["execute"];
}

interface IDeferred {
    promise: Promise<FolderDto[]>;
    resolve: (value: FolderDto[]) => void;
}

const createGateway = (execute: IFakeGateway["execute"]): IFakeGateway => {
    return { execute };
};

const createRepository = (gateway: IFakeGateway): RepositoryAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(ListFolderOptionsGateway, gateway);
    container.register(ListFolderOptionsRepository).inSingletonScope();
    return container.resolve(RepositoryAbstraction);
};

const deferred = (): IDeferred => {
    let resolve: (value: FolderDto[]) => void = () => undefined;
    const promise = new Promise<FolderDto[]>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const folders: FolderDto[] = [
    { id: "f2", title: "Controllers", parentId: "f1" },
    { id: "f1", title: "Products", parentId: null }
];

const options = [
    { id: "f1", label: "Products" },
    { id: "f2", label: "Products / Controllers" }
];

describe("ListFolderOptionsRepository", () => {
    it("maps the folders to path options and reads a type once", async () => {
        const execute = vi.fn().mockResolvedValue(folders);
        const repository = createRepository(createGateway(execute));

        const first = await repository.execute("wb:page");
        const second = await repository.execute("wb:page");

        expect(first.value).toEqual(options);
        expect(second.value).toEqual(options);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith("wb:page");
    });

    it("reads each type on its own", async () => {
        const execute = vi.fn().mockResolvedValue(folders);
        const repository = createRepository(createGateway(execute));

        await repository.execute("wb:page");
        await repository.execute("cms:article");

        expect(execute).toHaveBeenCalledTimes(2);
    });

    it("fails with the gateway's code and does not keep the failure", async () => {
        const execute = vi
            .fn()
            .mockRejectedValueOnce(
                new GatewayError({ code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            )
            .mockResolvedValue(folders);
        const repository = createRepository(createGateway(execute));

        const first = await repository.execute("wb:page");
        const second = await repository.execute("wb:page");

        expect(first.isFail()).toBe(true);
        expect(first.error).toBeInstanceOf(DomainError);
        expect(first.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(first.error.message).toBe("Not authorized!");
        expect(second.isOk()).toBe(true);
        expect(second.value).toEqual(options);
        expect(execute).toHaveBeenCalledTimes(2);
    });

    it("shares one pending call between concurrent calls for a type", async () => {
        const pending = deferred();
        const execute = vi.fn().mockReturnValue(pending.promise);
        const repository = createRepository(createGateway(execute));

        const first = repository.execute("wb:page");
        const second = repository.execute("wb:page");
        pending.resolve(folders);

        expect((await first).value).toEqual(options);
        expect((await second).value).toEqual(options);
        expect(execute).toHaveBeenCalledTimes(1);
    });

    describe("editor scope", () => {
        const createRoot = (gateway: IFakeGateway): Container => {
            const root = new Container();
            root.registerInstance(ListFolderOptionsGateway, gateway);
            root.register(ListFolderOptionsUseCase);
            return root;
        };

        const createEditor = (root: Container): Container => {
            const child = root.createChildContainer();
            MenuEditorPresenterFeature.register(child);
            return child;
        };

        it("shares the cache between resolves in one editor container", async () => {
            const execute = vi.fn().mockResolvedValue(folders);
            const editor = createEditor(createRoot(createGateway(execute)));

            const first = await editor.resolve(UseCaseAbstraction).execute("wb:page");
            const second = await editor.resolve(UseCaseAbstraction).execute("wb:page");

            expect(first.value).toEqual(options);
            expect(second.value).toEqual(options);
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it("starts a new cache in a new editor container", async () => {
            const execute = vi.fn().mockResolvedValue(folders);
            const root = createRoot(createGateway(execute));

            await createEditor(root).resolve(UseCaseAbstraction).execute("wb:page");
            await createEditor(root).resolve(UseCaseAbstraction).execute("wb:page");

            expect(execute).toHaveBeenCalledTimes(2);
        });
    });
});
