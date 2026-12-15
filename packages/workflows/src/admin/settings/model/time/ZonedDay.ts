import type { ResolveEndsOnParams } from "./ResolveEndsOnParams.js";
import type { ZonedDateParts } from "./ZonedDateParts.js";
import { SHORT_MONTH_NAMES } from "./timeTexts.js";

const MILLISECONDS_PER_SECOND = 1000;
const FALLBACK_TIME_ZONE = "UTC";

// An instant seen in one timezone: the wall-clock fields, the local date and the texts the settings page shows (R319, R320).
export class ZonedDay {
    private constructor(
        private readonly instant: number,
        private readonly timeZone: string
    ) {}

    // Today in `timeZone` at `now`: the earliest pickable day (R319).
    public static today(timeZone: string, now: number): ZonedDay {
        return new ZonedDay(now, timeZone);
    }

    // The day `date` (`yyyy-MM-dd`) in `timeZone`, held at the noon of that day.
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

    /*
     * The viewer's IANA timezone, the one zone the settings page computes, shows and names dates in
     * (R319). `UTC` when the browser resolves none or `Intl` throws (D179). The only time function
     * that reads the environment.
     */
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

    /*
     * The `endsOn` a save sends (R319, D124): the stored string unchanged when the date was not
     * changed (also an end that is not at the end of a day, e.g. saved in another zone); `null` when
     * cleared; else the end of the newly picked day in the viewer's zone.
     */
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

    // The `yyyy-MM-dd` of the instant in the zone: the date the Edit dialog pre-fills (R319).
    public localDate(): string {
        const parts = this.parts();
        const month = ZonedDay.pad(parts.month);
        const day = ZonedDay.pad(parts.day);

        return `${parts.year}-${month}-${day}`;
    }

    /*
     * Local midnight of the day in the browser: the date picker's `minDate`, because the picker's
     * calendar compares browser-local days (R337). The browser's zone is the viewer's zone the page
     * uses, except when that is the `UTC` fallback.
     */
    public midnight(): Date {
        const date = this.localDate();
        const [year, month, day] = date.split("-").map(Number);
        return new Date(year, month - 1, day);
    }

    /*
     * The UTC ISO string of 23:59:59.999 on the day in the zone (R319, D179). The offset is read at
     * the wall time taken as UTC and re-checked at the result, so on a day the zone changes its
     * offset the end still falls at 23:59:59.999 local. When the clock goes back at local midnight,
     * 23:59:59.999 occurs twice and the later one is used: it is the last instant whose local date is
     * still the picked day.
     */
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

    // The offset of the zone from UTC at the instant, in milliseconds (local minus UTC: 7200000 for CEST).
    public offsetMilliseconds(): number {
        return ZonedDay.offsetAt(this.instant, this.timeZone);
    }

    // Whether the day is before today in the zone at `now`; local dates are `yyyy-MM-dd`, which compare as strings (R319).
    public isPast(now: number): boolean {
        const today = ZonedDay.today(this.timeZone, now);
        return this.localDate() < today.localDate();
    }

    // The `d Mon yyyy` of the until label and hover, with the fixed month names (R320, R339).
    public formatDate(): string {
        const parts = this.parts();
        const month = SHORT_MONTH_NAMES[parts.month - 1];
        return `${parts.day} ${month} ${parts.year}`;
    }

    // The 24-hour `HH:mm` of the until label and hover (R320).
    public formatTime(): string {
        const parts = this.parts();
        const hour = ZonedDay.pad(parts.hour);
        const minute = ZonedDay.pad(parts.minute);
        return `${hour}:${minute}`;
    }

    /*
     * The Until cell (R320, QBZ-95): `End of {d Mon yyyy}` when the end falls in the 23:59 minute of
     * the viewer's zone; else `{d Mon yyyy}, {HH:mm}` in that zone.
     */
    public untilLabel(): string {
        const parts = this.parts();
        const date = this.formatDate();

        if (parts.hour === 23 && parts.minute === 59) {
            return `End of ${date}`;
        }

        const time = this.formatTime();
        return `${date}, ${time}`;
    }

    /*
     * The Until cell's hover (R320, QBZ-95): `{Ddd} {d} {Mon} {yyyy}, {HH:mm} {zone} ({IANA zone})`,
     * e.g. `Tue 20 Oct 2026, 23:59 CEST (Europe/Zagreb)`. Built from the parts, because ICU writes a
     * comma after the weekday and the design does not.
     */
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

    /*
     * The wall-clock fields of `instant` in `timeZone` from one `en-GB` `formatToParts` call (R319,
     * R320). `hourCycle: "h23"` makes midnight hour 0. There is no millisecond part; callers that
     * compare with the instant truncate it to its second (`offsetAt`).
     */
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

    /*
     * The offset of `timeZone` from UTC at `instant`, in milliseconds (local minus UTC: 7200000 for
     * CEST). `formatToParts` has no millisecond part, so the instant is truncated to its whole second
     * before it is compared with the wall time; otherwise the offset of `…:59.999` is off by 999 ms
     * and an end of day lands on the next local day (R319). The remainder is kept non-negative so an
     * instant before 1970 truncates the same way.
     */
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
