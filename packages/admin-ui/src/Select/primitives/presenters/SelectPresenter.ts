import type React from "react";
import { makeAutoObservable, observableRef } from "mobx";
import type {
    SelectOptionsVm,
    SelectTriggerVm,
    SelectOption as SelectOptionParams
} from "../SelectPrimitive.js";
import { type SelectRootVm } from "../SelectPrimitive.js";
import { SelectOption, SelectOptionMapper } from "../../domains/index.js";

interface SelectPresenterParams {
    options?: SelectOptionParams[];
    value?: string;
    placeholder?: string;
    displayResetAction?: boolean;
    onValueChange?: (value: string) => void;
    onValueReset?: () => void;
}

interface ISelectPresenter<TParams extends SelectPresenterParams = SelectPresenterParams> {
    vm: {
        selectRoot: SelectRootVm;
        selectTrigger: SelectTriggerVm;
        selectOptions: SelectOptionsVm;
    };
    init: (params: TParams) => void;
    changeValue: (value: string) => void;
    resetValue: () => void;
}

class SelectPresenter implements ISelectPresenter {
    private params?: SelectPresenterParams;
    private options?: SelectOption[];
    private displayResetAction = true;

    constructor() {
        this.params = undefined;
        // `params` holds React elements (icons, labels); deep-observing them breaks React 19 dev builds.
        makeAutoObservable<this, "params">(this, { params: observableRef });
    }

    init(params: SelectPresenterParams) {
        this.params = params;
        this.options = this.transformOptions(params.options);
        this.displayResetAction = params?.displayResetAction ?? true;
    }

    get vm() {
        return {
            selectRoot: {
                value: this.params?.value || ""
            },
            selectTrigger: {
                placeholder: this.params?.placeholder || "Select an option",
                hasValue: !!this.params?.value,
                displayResetAction: this.displayResetAction,
                selectedIcon: this.selectedIcon
            },
            selectOptions: {
                options: this.options?.map(option => SelectOptionMapper.toFormatted(option)) ?? []
            }
        };
    }

    private get selectedIcon(): React.ReactElement | undefined {
        const value = this.params?.value;
        if (!value) {
            return undefined;
        }
        return this.findIcon(this.options ?? [], value);
    }

    public changeValue = (value?: string) => {
        this.params?.onValueChange?.(value || "");
    };

    public resetValue = () => {
        this.params?.onValueChange?.("");
        this.params?.onValueReset?.();
    };

    private findIcon(options: SelectOption[], value: string): React.ReactElement | undefined {
        for (const option of options) {
            if (option.value === value) {
                return option.icon;
            }
            const nested = this.findIcon(option.options, value);
            if (nested) {
                return nested;
            }
        }
        return undefined;
    }

    private transformOptions(options: SelectPresenterParams["options"]): SelectOption[] {
        if (!options) {
            return [];
        }

        return options.map(option => {
            if (typeof option === "string") {
                return SelectOption.createFromString(option);
            }
            return SelectOption.create(option);
        });
    }
}

export { SelectPresenter, type ISelectPresenter, type SelectPresenterParams };
