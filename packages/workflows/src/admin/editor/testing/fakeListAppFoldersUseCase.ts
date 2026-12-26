import type { Mock } from "vitest";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";

export interface FakeListAppFoldersUseCase extends ListAppFoldersUseCase.Interface {
    execute: Mock<ListAppFoldersUseCase.Interface["execute"]>;
}
