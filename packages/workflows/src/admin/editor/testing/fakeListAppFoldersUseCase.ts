import type { Mock } from "vitest";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";

// The ListAppFolders use case as a test double: only `execute`, a vitest mock (R355).
export interface FakeListAppFoldersUseCase extends ListAppFoldersUseCase.Interface {
    execute: Mock<ListAppFoldersUseCase.Interface["execute"]>;
}
