import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { FmFile } from "~/features/shared/types.js";
import { DeleteFileRepository } from "~/features/deleteFile/abstractions.js";
import { UpdateFileRepository } from "~/features/updateFile/abstractions.js";
import { BulkDeleteFilesByIdsUseCase } from "~/features/bulkDeleteFilesByIds/BulkDeleteFilesByIdsUseCase.js";
import { BulkMoveFilesByIdsUseCase } from "~/features/bulkMoveFilesByIds/BulkMoveFilesByIdsUseCase.js";
import { BulkDeleteFilesPresenter as DeleteAbstraction } from "./abstractions.js";
import { BulkMoveFilesPresenter as MoveAbstraction } from "./abstractions.js";
import { BulkDeleteFilesPresenter } from "./BulkDeleteFilesPresenter.js";
import { BulkMoveFilesPresenter } from "./BulkMoveFilesPresenter.js";

const failure = new DomainError({
    code: "FileManager/File/NotAuthorizedError",
    message: "Not authorized!"
});

const file = (id: string) => ({ id, name: `${id}.jpg`, location: { folderId: "root" } }) as FmFile;

/*
 * A repository that fails for file `f1` and succeeds for the others. The presenters run the real
 * bulk use cases on top of it.
 */
function repositoryFailingForF1() {
    return {
        execute: vi.fn(async (params: { id: string }) => {
            return params.id === "f1" ? Result.fail(failure) : Result.ok(file(params.id) as any);
        })
    };
}

const cases = [
    {
        name: "BulkDeleteFilesPresenter",
        message: "File successfully deleted.",
        run: async () => {
            const container = new Container();
            const repository = repositoryFailingForF1();
            container.registerInstance(DeleteFileRepository, repository);
            container.register(BulkDeleteFilesByIdsUseCase);
            container.register(BulkDeleteFilesPresenter);
            const presenter = container.resolve(DeleteAbstraction);
            await presenter.execute([file("f1"), file("f2")]);
            return { repository, presenter };
        }
    },
    {
        name: "BulkMoveFilesPresenter",
        message: "File successfully moved.",
        run: async () => {
            const container = new Container();
            const repository = repositoryFailingForF1();
            container.registerInstance(UpdateFileRepository, repository);
            container.register(BulkMoveFilesByIdsUseCase);
            container.register(BulkMoveFilesPresenter);
            const presenter = container.resolve(MoveAbstraction);
            await presenter.execute([file("f1"), file("f2")], "folder-2");
            return { repository, presenter };
        }
    }
];

describe.each(cases)("$name", ({ run, message }) => {
    it("lists every file by its name, a failed one with its error", async () => {
        const { repository, presenter } = await run();

        expect(repository.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.processing).toBe(false);
        expect(presenter.vm.results).toEqual([
            {
                id: "f1",
                title: "f1.jpg",
                status: "failure",
                message: "Not authorized!",
                error: failure
            },
            { id: "f2", title: "f2.jpg", status: "success", message }
        ]);
    });
});
