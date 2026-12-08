import { Container } from "@webiny/feature/api";
import { ValueFilterFeature } from "~/valueFilter/index.js";
import { ValueFilterRegistry } from "~/valueFilter/index.js";

export const createValueFilterRegistry = (): ValueFilterRegistry.Interface => {
    const container = new Container();
    ValueFilterFeature.register(container);
    return container.resolve(ValueFilterRegistry);
};
