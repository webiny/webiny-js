import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";

interface ValidatorHook {
    // Runs once, before the next validation.
    beforeNext: (() => Promise<void>) | null;
}

export const validatorHook: ValidatorHook = { beforeNext: null };

class HookedMenuTreeValidatorImpl implements MenuTreeValidator.Interface {
    constructor(private readonly decoratee: MenuTreeValidator.Interface) {}

    async execute(input: MenuTreeValidator.Input) {
        const hook = validatorHook.beforeNext;
        if (hook) {
            validatorHook.beforeNext = null;
            await hook();
        }
        return this.decoratee.execute(input);
    }
}

export const HookedMenuTreeValidator = MenuTreeValidator.createDecorator({
    decorator: HookedMenuTreeValidatorImpl,
    dependencies: []
});
