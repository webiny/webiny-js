import { Result } from "@webiny/feature/api";
import { CreateFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { type ICreateFolderRepository } from "./abstractions.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById";
import { FolderModelProvider } from "~/domain/folder/abstractions.js";
import type { CmsEntryFolder } from "~/folder/folder.types.js";
import type { CreateFolderParams } from "~/folder/folder.types.js";
import type { Folder } from "~/folder/folder.types.js";
import { EntryToFolderMapper } from "../shared/EntryToFolderMapper.js";
import { FolderPersistenceError } from "~/domain/folder/errors.js";
import { FolderValidationError } from "~/domain/folder/errors.js";
import { Path } from "~/utils/Path.js";
import { EntryId } from "@webiny/api-headless-cms/exports/api/cms/entry.js";

class CreateFolderRepositoryImpl implements ICreateFolderRepository {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private folderModelProvider: FolderModelProvider.Interface
    ) {}

    async execute(data: CreateFolderParams): Promise<Result<Folder, RepositoryAbstraction.Error>> {
        const folderModel = await this.folderModelProvider.get();
        // Check if folder already exists
        const checkResult = await this.checkExistingFolder({
            type: data.type,
            slug: data.slug,
            parentId: data.parentId
        });

        if (checkResult.isFail()) {
            return Result.fail(checkResult.error);
        }

        // Create folder path
        const pathResult = await this.createFolderPath({
            type: data.type,
            slug: data.slug,
            parentId: data.parentId
        });

        if (pathResult.isFail()) {
            return Result.fail(pathResult.error);
        }

        // Create the entry
        const result = await this.createEntry.execute<CmsEntryFolder>(folderModel, {
            values: {
                ...data,
                parentId: data.parentId || null,
                path: pathResult.value
            }
        });

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/ValidationError") {
                return Result.fail(new FolderValidationError(result.error.message));
            }
            return Result.fail(new FolderPersistenceError(result.error));
        }

        const folder = EntryToFolderMapper.toFolder(result.value);
        return Result.ok(folder);
    }

    private async checkExistingFolder(params: {
        type: string;
        slug: string;
        parentId?: string | null;
        excludeId?: string;
    }): Promise<Result<void, RepositoryAbstraction.Error>> {
        const folderModel = await this.folderModelProvider.get();
        const { type, slug, parentId, excludeId } = params;

        const result = await this.listLatestEntries.execute<CmsEntryFolder>(folderModel, {
            where: {
                latest: true,
                values: {
                    type,
                    slug,
                    parentId
                },
                ...(excludeId ? { entryId_not: excludeId } : {})
            },
            limit: 1
        });

        if (result.isFail()) {
            return Result.fail(new FolderPersistenceError(result.error));
        }

        const { entries } = result.value;

        if (entries.length > 0) {
            return Result.fail(
                new FolderValidationError(
                    `Folder with slug "${slug}" already exists at this level.`
                )
            );
        }

        return Result.ok();
    }

    private async createFolderPath(params: {
        type: string;
        slug: string;
        parentId?: string | null;
    }): Promise<Result<string, RepositoryAbstraction.Error>> {
        const folderModel = await this.folderModelProvider.get();
        const { type, slug, parentId } = params;

        if (!parentId) {
            return Result.ok(Path.create(slug));
        }

        const parentResult = await this.getEntryById.execute<CmsEntryFolder>(
            folderModel,
            EntryId.from(parentId).toString()
        );

        if (parentResult.isFail()) {
            return Result.fail(
                new FolderPersistenceError(
                    new Error("Parent folder not found. Unable to create the folder path")
                )
            );
        }

        const parentFolder = EntryToFolderMapper.toFolder(parentResult.value);

        // Security: a folder cannot be planted under a folder of another type (another app).
        if (parentFolder.type !== type) {
            return Result.fail(
                new FolderValidationError("Parent folder must be of the same type as the folder.")
            );
        }

        return Result.ok(Path.create(slug, parentFolder.path));
    }
}

export const CreateFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateFolderRepositoryImpl,
    dependencies: [
        CreateEntryUseCase,
        ListLatestEntriesUseCase,
        GetEntryByIdUseCase,
        FolderModelProvider
    ]
});
