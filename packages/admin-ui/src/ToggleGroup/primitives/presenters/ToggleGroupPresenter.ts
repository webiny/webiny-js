import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { ToggleGroupVm } from "../ToggleGroupPrimitive.js";
import type { ToggleGroupItemParams } from "../../domains/index.js";
import { ToggleGroupItem } from "../../domains/index.js";
import { ToggleGroupItemFormatter } from "../../domains/index.js";

interface ToggleGroupPresenterParams {
    items: ToggleGroupItemParams[];
    onChange?: (value: string | string[]) => void;
}

interface IToggleGroupPresenter {
    vm: ToggleGroupVm;
    init: (params: ToggleGroupPresenterParams) => void;
    changeValue: (value: string | string[]) => void;
}

class ToggleGroupPresenter implements IToggleGroupPresenter {
    private params?: ToggleGroupPresenterParams = undefined;

    constructor() {
        // `params` holds React elements (icons, labels); deep-observing them breaks React 19 dev builds.
        makeAutoObservable<this, "params">(this, { params: observableRef });
    }

    public init = (params: ToggleGroupPresenterParams) => {
        this.params = params;
    };

    get vm(): ToggleGroupVm {
        return {
            items: (this.params?.items ?? [])
                .map(item => ToggleGroupItem.create(item))
                .map(item => ToggleGroupItemFormatter.format(item))
        };
    }

    public changeValue = (value: string | string[]) => {
        this.params?.onChange?.(value);
    };
}

export { ToggleGroupPresenter, type ToggleGroupPresenterParams, type IToggleGroupPresenter };
