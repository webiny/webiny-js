import React, { useState } from "react";
import { UTC_TIMEZONES } from "@webiny/utils";
import { Calendar } from "~/Calendar/index.js";
import { PopoverPrimitive } from "~/Popover/index.js";
import { SelectPrimitive } from "~/Select/index.js";
import type { DateTimeLocalPickerProps } from "../utils/types.js";
import type { DateTimeTzPickerProps } from "../utils/types.js";
import { extractTimezone } from "../utils/dateHelpers.js";
import { formatDateForDisplay } from "../utils/dateHelpers.js";
import { formatTimeValue } from "../utils/dateHelpers.js";
import { getLocalTimezone } from "../utils/dateHelpers.js";
import { parseTimeValue } from "../utils/dateHelpers.js";
import { toIsoWithTz } from "../utils/dateHelpers.js";
import { parseToDate } from "../utils/timezoneHelpers.js";
import { utcToTimezoneDate } from "../utils/timezoneHelpers.js";
import { DatePickerTrigger } from "./components/DatePickerTrigger.js";
import { TimePicker } from "./components/TimePicker.js";

type DateTimePickerInternalProps = (DateTimeLocalPickerProps | DateTimeTzPickerProps) & {
    withTimezone: boolean;
};

const timezoneOptions = UTC_TIMEZONES.map(tz => ({
    value: tz.value,
    label: tz.label
}));

const DateTimePicker = ({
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
    withTimezone,
    displayFormat,
    minDate,
    maxDate,
    "aria-labelledby": labelledBy
}: DateTimePickerInternalProps) => {
    const [open, setOpen] = useState(false);

    const existingTz = withTimezone && value ? extractTimezone(value) : undefined;
    const [selectedTimezone, setSelectedTimezone] = useState(getLocalTimezone());
    // The value carries its own offset; the selected one applies only until a value exists.
    const timezone = existingTz || selectedTimezone;

    const handleOpenChange = (isOpen: boolean) => {
        setOpen(isOpen);
        if (onOpenChange) {
            onOpenChange(isOpen);
        }
    };

    const currentDate = parseToDate(value);

    const displayDate =
        withTimezone && currentDate ? utcToTimezoneDate(currentDate, timezone) : currentDate;

    const displayValue = withTimezone
        ? displayDate
            ? formatDateForDisplay(toIsoWithTz(displayDate, timezone), "dateTimeTz", displayFormat)
            : undefined
        : formatDateForDisplay(value, "dateTimeLocal", displayFormat);

    const timeValue = displayDate ? formatTimeValue(displayDate) : "";

    const emitChange = (date: Date, tz?: string) => {
        if (!onChange) {
            return;
        }
        if (withTimezone) {
            // Wall time of `date` is the time in the selected timezone: "2026-05-01T14:30:00+02:00".
            onChange(toIsoWithTz(date, tz || timezone));
        } else {
            // Absolute instant: "2026-05-01T12:30:00.000Z".
            onChange(date.toISOString());
        }
    };

    const handleDateSelect = (date: Date | undefined) => {
        if (!date) {
            return;
        }
        if (displayDate) {
            date.setHours(displayDate.getHours(), displayDate.getMinutes());
        }
        emitChange(date);
    };

    const handleTimeChange = (time: string | undefined) => {
        if (!time) {
            return;
        }
        const parsed = parseTimeValue(time);
        if (!parsed) {
            return;
        }
        const base = displayDate ? new Date(displayDate) : new Date();
        base.setHours(parsed.hours, parsed.minutes, 0, 0);
        emitChange(base);
    };

    const handleTimezoneChange = (tz: string) => {
        setSelectedTimezone(tz);
        // Keep the picked wall time, re-label it with the new offset.
        if (displayDate) {
            emitChange(displayDate, tz);
        }
    };

    return (
        <div className={className}>
            <PopoverPrimitive open={open} onOpenChange={handleOpenChange}>
                <DatePickerTrigger
                    aria-labelledby={labelledBy}
                    displayValue={displayValue}
                    placeholder={placeholder ?? "Pick date & time"}
                    disabled={disabled}
                    size={size}
                    variant={variant}
                    invalid={invalid}
                />
                <PopoverPrimitive.Content align="start">
                    <div className="flex flex-col gap-sm">
                        <Calendar
                            mode="single"
                            selected={displayDate}
                            onSelect={handleDateSelect}
                            weekStartsOn={weekStartsOn}
                            disabled={[
                                ...(minDate ? [{ before: minDate }] : []),
                                ...(maxDate ? [{ after: maxDate }] : [])
                            ]}
                        />
                        <div className="flex gap-sm px-md pb-md">
                            <div className="flex-1">
                                <TimePicker
                                    value={timeValue}
                                    onChange={handleTimeChange}
                                    disabled={disabled}
                                    size="md"
                                />
                            </div>
                            {withTimezone && (
                                <div className="flex-1">
                                    <SelectPrimitive
                                        value={timezone}
                                        onChange={handleTimezoneChange}
                                        options={timezoneOptions}
                                        disabled={disabled}
                                        size="md"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </PopoverPrimitive.Content>
            </PopoverPrimitive>
        </div>
    );
};

export { DateTimePicker };
