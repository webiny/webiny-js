import { createFeature } from "@webiny/feature/admin";
import { RequiredValidator } from "./validators/index.js";
import { UniqueValidator } from "./validators/index.js";
import { MinLengthValidator } from "./validators/index.js";
import { MaxLengthValidator } from "./validators/index.js";
import { GteValidator } from "./validators/index.js";
import { LteValidator } from "./validators/index.js";
import { InValidator } from "./validators/index.js";
import { PatternValidator } from "./validators/index.js";
import { DateGteValidator } from "./validators/index.js";
import { DateLteValidator } from "./validators/index.js";
import { DefaultPatternFactory } from "./DefaultPatternFactory.js";

export const CmsFieldValidatorFeature = createFeature({
    name: "CmsFieldValidators",
    register(container) {
        container.register(RequiredValidator);
        container.register(UniqueValidator);
        container.register(MinLengthValidator);
        container.register(MaxLengthValidator);
        container.register(GteValidator);
        container.register(LteValidator);
        container.register(InValidator);
        container.register(PatternValidator);
        container.register(DateGteValidator);
        container.register(DateLteValidator);
        container.register(DefaultPatternFactory);
    }
});
