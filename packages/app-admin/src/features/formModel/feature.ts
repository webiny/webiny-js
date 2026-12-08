import { createFeature } from "@webiny/feature/admin";
import { FormModelFactory as Abstraction } from "./abstractions.js";
import { FormModelFactory } from "./FormModelFactory.js";
import { ConditionRuleEvaluator } from "./ConditionRuleEvaluator.js";
import { AccessControlRuleEvaluator } from "./AccessControlRuleEvaluator.js";
import { FieldBuilderRegistry } from "./FieldBuilderRegistry.js";
import { TextFieldType } from "./fieldTypes/index.js";
import { NumberFieldType } from "./fieldTypes/index.js";
import { BooleanFieldType } from "./fieldTypes/index.js";
import { DateTimeFieldType } from "./fieldTypes/index.js";
import { FileFieldType } from "./fieldTypes/index.js";
import { FileUrlFieldType } from "./fieldTypes/index.js";
import { ObjectFieldType } from "./fieldTypes/index.js";
import { LexicalFieldType } from "./fieldTypes/index.js";
import { PasswordFieldType } from "./fieldTypes/index.js";
import { PermissionsFieldType } from "./fieldTypes/index.js";
import { RolesMultiSelectFieldType } from "./fieldTypes/index.js";

export const FormModelFeature = createFeature({
    name: "FormModel",
    register(container) {
        container.register(TextFieldType);
        container.register(NumberFieldType);
        container.register(BooleanFieldType);
        container.register(DateTimeFieldType);
        container.register(FileFieldType);
        container.register(FileUrlFieldType);
        container.register(ObjectFieldType);
        container.register(LexicalFieldType);
        container.register(PasswordFieldType);
        container.register(PermissionsFieldType);
        container.register(RolesMultiSelectFieldType);

        container.register(FieldBuilderRegistry).inSingletonScope();
        container.register(ConditionRuleEvaluator).inSingletonScope();
        container.register(AccessControlRuleEvaluator).inSingletonScope();
        container.register(FormModelFactory).inSingletonScope();
    },
    resolve(container) {
        return {
            formModelFactory: container.resolve(Abstraction)
        };
    }
});
