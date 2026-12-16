import type { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions/index.js";
import { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/CopyEditorPresenter.js";

const NOT_EXPECTED = "Not expected in this test.";

/**
 * The copy editor for editor tests that never restore a node: registers
 * `CopyEditorPresenter` and a `RestoreMenuNodesUseCase` that answers a failed `Result`. The tests
 * register `GetMenuUseCase` and `GetMenuCopiesUseCase` themselves, and the mode and sync use
 * cases through `registerLanguageCopiesFakes`.
 */
export const registerCopyEditorFakes = (container: Container): void => {
    const fail = async () => Result.fail(new DomainError({ message: NOT_EXPECTED }));
    container.registerInstance(RestoreMenuNodesUseCase, {
        execute: fail
    } as unknown as RestoreMenuNodesUseCase.Interface);
    container.register(CopyEditorPresenter);
};
