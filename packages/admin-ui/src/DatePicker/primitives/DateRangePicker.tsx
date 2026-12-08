import React, { useState } from "react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Calendar } from "~/Calendar/index.js";
import { PopoverPrimitive } from "~/Popover/index.js";
import type { DateRangePickerProps } from "../utils/types.js";
import { formatDateForDisplay } from "../utils/dateHelpers.js";
import { parseDateValue } from "../utils/dateHelpers.js";
import { DatePickerTrigger } from "./components/DatePickerTrigger.js";

const toDateStr = (d: Date) => format(d, "yyyy-MM-dd");

const DateRangePicker = ({
    value,
    onChange,
    placeholder,
    disabled,
    size,
    variant,
    invalid,
    weekStartsOn,
    onOpenChange,
    className,
    displayFormat,
    "aria-labelledby": labelledBy
}: DateRangePickerProps) => {
    const [open, setOpen] = useState(false);

    const handleOpenChange = (isOpen: boolean) => {
        setOpen(isOpen);
        if (onOpenChange) {
            onOpenChange(isOpen);
        }
    };

    const displayValue = formatDateForDisplay(value, "dateRange", displayFormat);

    const handleRangeSelect = (range: DateRange | undefined) => {
        if (onChange) {
            if (range?.from) {
                onChange({
                    from: toDateStr(range.from),
                    to: range.to ? toDateStr(range.to) : undefined
                });
            } else {
                onChange(undefined);
            }
        }
    };

    const selected: DateRange | undefined = value?.from
        ? {
              from: parseDateValue(value.from),
              to: value.to ? parseDateValue(value.to) : undefined
          }
        : undefined;

    return (
        <div className={className}>
            <PopoverPrimitive open={open} onOpenChange={handleOpenChange}>
                <DatePickerTrigger
                    aria-labelledby={labelledBy}
                    displayValue={displayValue}
                    placeholder={placeholder ?? "Pick a date range"}
                    disabled={disabled}
                    size={size}
                    variant={variant}
                    invalid={invalid}
                />
                <PopoverPrimitive.Content align="start">
                    <Calendar
                        mode="range"
                        selected={selected}
                        onSelect={handleRangeSelect}
                        numberOfMonths={2}
                        weekStartsOn={weekStartsOn}
                    />
                </PopoverPrimitive.Content>
            </PopoverPrimitive>
        </div>
    );
};

export { DateRangePicker };
