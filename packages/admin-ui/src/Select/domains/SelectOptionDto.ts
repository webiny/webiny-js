import type React from "react";

export interface SelectOptionDto {
    label: string;
    value?: string;
    options?: SelectOptionDto[];
    disabled?: boolean;
    separator?: boolean;
    /**
     * Shown before the option label in the list, and in the trigger while the option is selected.
     */
    icon?: React.ReactElement;
}
