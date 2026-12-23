import type { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ChangeMenuSlugUseCase } from "~/admin/features/ChangeMenuSlug/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";

const NOT_EXPECTED = "Not expected in this test.";

// Tests register `DuplicateMenuPresenter` themselves.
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
