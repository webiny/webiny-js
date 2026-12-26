import type { PickerOption } from "~/admin/components/picker/PickerOption.js";

export const createPickerOption = (overrides: Partial<PickerOption> = {}): PickerOption => {
    return {
        id: "option-1",
        label: "Option",
        description: null,
        warning: null,
        muted: false,
        disabled: false,
        icon: null,
        note: null,
        ...overrides
    };
};
