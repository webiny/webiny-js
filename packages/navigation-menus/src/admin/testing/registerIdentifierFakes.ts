import type { Container } from "@webiny/di";
import { DomainError, Result } from "@webiny/feature/admin";
import { ChangeMenuSlugUseCase } from "~/admin/features/ChangeMenuSlug/abstractions.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions.js";

const NOT_EXPECTED = "Not expected in this test.";

/**
 * The identifier and duplicate use cases for editor tests that never change the identifier or
 * duplicate the menu (7e Task 11): each answers a failed `Result`. The tests register
 * `DuplicateMenuPresenter` themselves.
 */
export const registerIdentifierFakes = (container: Container): void => {
    const fail = async () => Result.fail(new DomainError({ message: NOT_EXPECTED }));
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: fail
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(ChangeMenuSlugUseCase, {
        execute: fail
    } as unknown as ChangeMenuSlugUseCase.Interface);
    container.registerInstance(DuplicateMenuGroupUseCase, {
        execute: fail
    } as unknown as DuplicateMenuGroupUseCase.Interface);
};
