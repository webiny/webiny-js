import React from "react";
import { ReactComponent as ScheduleIcon } from "@webiny/icons/schedule.svg";
import { Icon } from "~/Icon/index.js";
import { InputPrimitive } from "~/Input/index.js";
import { type InputPrimitiveProps } from "~/Input/index.js";

interface TimePickerProps {
    "aria-labelledby"?: string;
    value?: string;
    onChange?: (value: string | undefined) => void;
    disabled?: boolean;
    size?: InputPrimitiveProps["size"];
    variant?: InputPrimitiveProps["variant"];
    invalid?: InputPrimitiveProps["invalid"];
    className?: string;
}

const TimePicker = ({
    "aria-labelledby": labelledBy,
    value,
    onChange,
    disabled,
    size,
    variant,
    invalid,
    className
}: TimePickerProps) => {
    return (
        <InputPrimitive
            type="time"
            aria-labelledby={labelledBy}
            value={value ?? ""}
            onChange={onChange}
            disabled={disabled}
            size={size}
            variant={variant}
            invalid={invalid}
            className={className}
            startIcon={<Icon icon={<ScheduleIcon />} label="Time" size="sm" color="inherit" />}
        />
    );
};

export { TimePicker, type TimePickerProps };
