import type { ResolveEndsOnParams } from "./ResolveEndsOnParams.js";
import type { ZonedDateParts } from "./ZonedDateParts.js";
import { SHORT_MONTH_NAMES } from "./timeTexts.js";

const MILLISECONDS_PER_SECOND = 1000;
const FALLBACK_TIME_ZONE = "UTC";

export class ZonedDay {
    private constructor(
        private readonly instant: number,
        private readonly timeZone: string
    ) {}

    public static today(timeZone: string, now: number): ZonedDay {
        return new ZonedDay(now, timeZone);
    }

    public static fromLocalDate(date: string, timeZone: string): ZonedDay {
        const [year, month, day] = date.split("-").map(Number);
        const wallTime = Date.UTC(year, month - 1, day, 12, 0, 0, 0);
        const offset = ZonedDay.offsetAt(wallTime, timeZone);

        return new ZonedDay(wallTime - offset, timeZone);
    }

    public static fromInstant(instant: string, timeZone: string): ZonedDay {
        const time = Date.parse(instant);
        return new ZonedDay(time, timeZone);
    }

    public static resolveViewerTimeZone(): string {
        try {
            const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (!timeZone) {
                return FALLBACK_TIME_ZONE;
            }
            return timeZone;
        } catch {
            return FALLBACK_TIME_ZONE;
        }
    }

    public static resolveEndsOn(params: ResolveEndsOnParams): string | null {
        const { pickedDate, originalDate, originalEndsOn, timeZone } = params;

        if (pickedDate === null) {
            return null;
        }
        if (pickedDate === originalDate && originalEndsOn !== null) {
            return originalEndsOn;
        }
        return ZonedDay.fromLocalDate(pickedDate, timeZone).endOfDay();
    }

    public parts(): ZonedDateParts {
        return ZonedDay.partsAt(this.instant, this.timeZone);
    }

    public localDate(): string {
        const parts = this.parts();
        const month = ZonedDay.pad(parts.month);
        const day = ZonedDay.pad(parts.day);

        return `${parts.year}-${month}-${day}`;
    }

    public midnight(): Date {
        const date = this.localDate();
        const [year, month, day] = date.split("-").map(Number);
        return new Date(year, month - 1, day);
    }

    public endOfDay(): string {
        const timeZone = this.timeZone;
        const date = this.localDate();
        const [year, month, day] = date.split("-").map(Number);
        const wallTime = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
        const firstOffset = ZonedDay.offsetAt(wallTime, timeZone);
        let instant = wallTime - firstOffset;

        const checkedOffset = ZonedDay.offsetAt(instant, timeZone);
        if (checkedOffset !== firstOffset) {
            instant = wallTime - checkedOffset;
        }

        const offsetAfter = ZonedDay.offsetAt(instant + 1, timeZone);
        const laterInstant = wallTime - offsetAfter;
        if (laterInstant > instant) {
            const parts = ZonedDay.partsAt(laterInstant, timeZone);
            const isSameWallTime =
                parts.year === year &&
                parts.month === month &&
                parts.day === day &&
                parts.hour === 23 &&
                parts.minute === 59 &&
                parts.second === 59;
            if (isSameWallTime) {
                instant = laterInstant;
            }
        }

        return new Date(instant).toISOString();
    }

    public offsetMilliseconds(): number {
        return ZonedDay.offsetAt(this.instant, this.timeZone);
    }

    public isPast(now: number): boolean {
        const today = ZonedDay.today(this.timeZone, now);
        return this.localDate() < today.localDate();
    }

    public formatDate(): string {
        const parts = this.parts();
        const month = SHORT_MONTH_NAMES[parts.month - 1];
        return `${parts.day} ${month} ${parts.year}`;
    }

    public formatTime(): string {
        const parts = this.parts();
        const hour = ZonedDay.pad(parts.hour);
        const minute = ZonedDay.pad(parts.minute);
        return `${hour}:${minute}`;
    }

    public untilLabel(): string {
        const parts = this.parts();
        const date = this.formatDate();

        if (parts.hour === 23 && parts.minute === 59) {
            return `End of ${date}`;
        }

        const time = this.formatTime();
        return `${date}, ${time}`;
    }

    public untilTitle(): string {
        const parts = this.parts();
        const date = this.formatDate();
        const time = this.formatTime();

        return `${parts.weekday} ${date}, ${time} ${parts.zoneName} (${this.timeZone})`;
    }

    private static pad(value: number): string {
        return String(value).padStart(2, "0");
    }

    private static readPart(
        parts: Intl.DateTimeFormatPart[],
        type: Intl.DateTimeFormatPartTypes
    ): string {
        const part = parts.find(candidate => candidate.type === type);
        if (!part) {
            return "";
        }
        return part.value;
    }

    private static partsAt(instant: number, timeZone: string): ZonedDateParts {
        const formatter = new Intl.DateTimeFormat("en-GB", {
            timeZone,
            weekday: "short",
            year: "numeric",
            month: "numeric",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23",
            timeZoneName: "short"
        });
        const parts = formatter.formatToParts(instant);
        const year = ZonedDay.readPart(parts, "year");
        const month = ZonedDay.readPart(parts, "month");
        const day = ZonedDay.readPart(parts, "day");
        const hour = ZonedDay.readPart(parts, "hour");
        const minute = ZonedDay.readPart(parts, "minute");
        const second = ZonedDay.readPart(parts, "second");

        return {
            year: Number(year),
            month: Number(month),
            day: Number(day),
            hour: Number(hour),
            minute: Number(minute),
            second: Number(second),
            weekday: ZonedDay.readPart(parts, "weekday"),
            zoneName: ZonedDay.readPart(parts, "timeZoneName")
        };
    }

    // Truncate to the whole second: `formatToParts` has no milliseconds, so `…:59.999` would land on the next day.
    private static offsetAt(instant: number, timeZone: string): number {
        const parts = ZonedDay.partsAt(instant, timeZone);
        const wallTime = Date.UTC(
            parts.year,
            parts.month - 1,
            parts.day,
            parts.hour,
            parts.minute,
            parts.second
        );
        const remainder =
            ((instant % MILLISECONDS_PER_SECOND) + MILLISECONDS_PER_SECOND) %
            MILLISECONDS_PER_SECOND;
        const wholeSecond = instant - remainder;

        return wallTime - wholeSecond;
    }
}
