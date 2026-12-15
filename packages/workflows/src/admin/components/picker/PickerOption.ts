import type { PickerOptionIcon } from "./PickerOptionIcon.js";

export interface PickerOption {
    id: string;
    label: string;
    description: string | null;
    warning: string | null;
    muted: boolean;
    disabled: boolean;
    icon: PickerOptionIcon | null;
    note: string | null;
}
