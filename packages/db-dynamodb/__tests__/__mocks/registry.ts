import { Container } from "@webiny/feature/api";
import { ValueFilterFeature } from "~/feature/ValueFilter";
import { ValueFilterRegistry } from "~/feature/ValueFilter";

export const createValueFilterRegistry = (): ValueFilterRegistry.Interface => {
    const container = new Container();
    ValueFilterFeature.register(container);
    return container.resolve(ValueFilterRegistry);
};
