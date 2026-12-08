import { Container } from "@webiny/feature/api";
import { ValueFilterFeature } from "~/feature/ValueFilter";
import { FilterUtil } from "~/feature/FilterUtil";
import { FilterUtilFeature } from "~/feature/FilterUtil";

export const createFilterUtil = (): FilterUtil.Interface => {
    const container = new Container();
    ValueFilterFeature.register(container);
    FilterUtilFeature.register(container);
    return container.resolve(FilterUtil);
};
