import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { FileFieldsProvider } from "./shared/abstractions.js";
import { FilesListCache } from "./shared/abstractions.js";
import type { FmFile } from "./shared/types.js";
import { DeleteFileGateway } from "./deleteFile/abstractions.js";
import { DeleteFileRepository } from "./deleteFile/DeleteFileRepository.js";
import { UpdateFileGateway } from "./updateFile/abstractions.js";
import { UpdateFileRepository } from "./updateFile/UpdateFileRepository.js";
import { BulkDeleteFilesByIdsUseCase as BulkDeleteAbstraction } from "./bulkDeleteFilesByIds/abstractions.js";
import { BulkDeleteFilesByIdsUseCase } from "./bulkDeleteFilesByIds/BulkDeleteFilesByIdsUseCase.js";
import { BulkMoveFilesByIdsUseCase as BulkMoveAbstraction } from "./bulkMoveFilesByIds/abstractions.js";
import { BulkMoveFilesByIdsUseCase } from "./bulkMoveFilesByIds/BulkMoveFilesByIdsUseCase.js";

const FILE_FIELDS = ["id", "name", "location { folderId }"];

function file(id: string, folderId = "root"): FmFile {
    return {
        id,
        name: `${id}.jpg`,
        key: `files/${id}.jpg`,
        src: `https://cdn.example.com/files/${id}.jpg`,
        type: "image/jpeg",
        size: 1024,
        metadata: {},
        tags: [],
        createdOn: "2025-01-01T00:00:00Z",
        savedOn: "2025-01-01T00:00:00Z",
        createdBy: { id: "user-1", displayName: "Test User", type: "admin" },
        savedBy: { id: "user-1", displayName: "Test User", type: "admin" },
        location: { folderId }
    } as FmFile;
}

const notAuthorized = () =>
    new GatewayError({
        code: "FileManager/File/NotAuthorizedError",
        message: "Not authorized!",
        data: { reason: "read-only" }
    });

/*
 * The real repositories and bulk use cases, with only the gateways mocked. Ids listed in `failing`
 * are rejected by the API. The gateways record how many calls were in flight at once.
 */
function setup(fileIds: string[], failing: string[] = []) {
    let inFlight = 0;
    let maxInFlight = 0;
    const track = async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise(resolve => setTimeout(resolve, 1));
        inFlight--;
    };

    const deleteGateway: DeleteFileGateway.Interface = {
        execute: vi.fn(async ({ id }) => {
            await track();
            if (failing.includes(id)) {
                throw notAuthorized();
            }
            return true;
        })
    };
    const updateGateway: UpdateFileGateway.Interface = {
        execute: vi.fn(async ({ id, data }) => {
            await track();
            if (failing.includes(id)) {
                throw notAuthorized();
            }
            return file(id, data.location!.folderId);
        })
    };

    const cache = new ListCache<FmFile>();
    cache.addItems(fileIds.map(id => file(id)));

    const container = new Container();
    container.registerInstance(FilesListCache, cache);
    container.registerInstance(FileFieldsProvider, { execute: async () => FILE_FIELDS });
    container.registerInstance(DeleteFileGateway, deleteGateway);
    container.registerInstance(UpdateFileGateway, updateGateway);
    container.register(DeleteFileRepository).inSingletonScope();
    container.register(UpdateFileRepository).inSingletonScope();
    container.register(BulkDeleteFilesByIdsUseCase);
    container.register(BulkMoveFilesByIdsUseCase);

    return {
        cache,
        deleteGateway,
        updateGateway,
        maxInFlight: () => maxInFlight,
        bulkDelete: container.resolve(BulkDeleteAbstraction),
        bulkMove: container.resolve(BulkMoveAbstraction)
    };
}

describe("BulkDeleteFilesByIdsUseCase", () => {
    it("deletes every file and reports a failed one in its own item, in the order of the ids", async () => {
        const { bulkDelete, deleteGateway, cache } = setup(["f1", "f2", "f3"], ["f2"]);

        const outcome = await bulkDelete.execute({ ids: ["f1", "f2", "f3"] });

        expect(outcome.isOk()).toBe(true);
        expect(deleteGateway.execute).toHaveBeenCalledTimes(3);

        const [first, second, third] = outcome.value;
        expect(first.id).toBe("f1");
        expect(first.result.isOk()).toBe(true);
        expect(second.id).toBe("f2");
        expect(second.result.isFail()).toBe(true);
        expect(second.result.error?.code).toBe("FileManager/File/NotAuthorizedError");
        expect(second.result.error?.message).toBe("Not authorized!");
        expect(second.result.error?.data).toEqual({ reason: "read-only" });
        expect(third.id).toBe("f3");
        expect(third.result.isOk()).toBe(true);

        // Only the deleted files leave the list.
        expect(cache.getItems().map(item => item.id)).toEqual(["f2"]);
    });

    it("has at most 10 files in flight", async () => {
        const ids = Array.from({ length: 25 }, (_, index) => `f${index}`);
        const { bulkDelete, deleteGateway, maxInFlight } = setup(ids);

        const outcome = await bulkDelete.execute({ ids });

        expect(deleteGateway.execute).toHaveBeenCalledTimes(25);
        expect(outcome.value.map(item => item.id)).toEqual(ids);
        expect(maxInFlight()).toBe(10);
    });
});

describe("BulkMoveFilesByIdsUseCase", () => {
    it("updates every file's location, with the File Manager's fields, and reports a failed one", async () => {
        const { bulkMove, updateGateway, cache } = setup(["f1", "f2"], ["f1"]);

        const outcome = await bulkMove.execute({ ids: ["f1", "f2"], folderId: "folder-2" });

        expect(updateGateway.execute).toHaveBeenCalledWith({
            id: "f1",
            data: { location: { folderId: "folder-2" } },
            fields: FILE_FIELDS
        });
        expect(updateGateway.execute).toHaveBeenCalledWith({
            id: "f2",
            data: { location: { folderId: "folder-2" } },
            fields: FILE_FIELDS
        });

        const [first, second] = outcome.value;
        expect(first.id).toBe("f1");
        expect(first.result.error?.code).toBe("FileManager/File/NotAuthorizedError");
        expect(second.id).toBe("f2");
        expect(second.result.value?.location.folderId).toBe("folder-2");

        // The moved file is updated in the list; the failed one keeps its folder.
        const folders = cache.getItems().map(item => [item.id, item.location.folderId]);
        expect(folders).toEqual([
            ["f1", "root"],
            ["f2", "folder-2"]
        ]);
    });
});
