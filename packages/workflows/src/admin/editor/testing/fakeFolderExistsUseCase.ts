import type { Mock } from "vitest";
import type { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";

export interface FakeFolderExistsUseCase extends FolderExistsUseCase.Interface {
    execute: Mock<FolderExistsUseCase.Interface["execute"]>;
}
