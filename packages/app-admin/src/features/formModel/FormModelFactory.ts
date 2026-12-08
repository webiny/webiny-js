import { FormModel } from "./FormModel.js";
import { FormModelFactory as Abstraction } from "./abstractions.js";
import { FieldBuilderRegistry } from "./abstractions.js";
import { RuleEvaluator } from "./abstractions.js";
import { type IFormModelFactory } from "./abstractions.js";
import { type IFormModelConfig } from "./abstractions.js";
import { type IFormModel } from "./abstractions.js";
import { type IFieldBuilderRegistry } from "./abstractions.js";
import { type IRuleEvaluator } from "./abstractions.js";

class FormModelFactoryImpl implements IFormModelFactory {
    constructor(
        private evaluators: IRuleEvaluator[],
        private registry: IFieldBuilderRegistry
    ) {}

    create<T = Record<string, any>>(config: IFormModelConfig): IFormModel<T> {
        const provided = config.ruleEvaluators ?? [];
        return new FormModel(
            {
                ...config,
                ruleEvaluators: [...this.evaluators, ...provided]
            },
            this.registry
        ) as IFormModel<T>;
    }
}

export const FormModelFactory = Abstraction.createImplementation({
    implementation: FormModelFactoryImpl,
    dependencies: [[RuleEvaluator, { multiple: true }], FieldBuilderRegistry]
});
