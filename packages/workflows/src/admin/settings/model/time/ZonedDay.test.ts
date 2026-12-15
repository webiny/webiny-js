// @vitest-environment jsdom
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ZonedDay } from "./ZonedDay.js";

const HOUR = 3600000;
const END_OF_20_OCT_ZAGREB = "2026-10-20T21:59:59.999Z";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const shortZoneName = (instant: string, timeZone: string): string => {
    const formatter = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "short" });
    const time = Date.parse(instant);
    const parts = formatter.formatToParts(time);
    const part = parts.find(candidate => candidate.type === "timeZoneName");
    if (!part) {
        return "";
    }
    return part.value;
};

// Makes `Intl.DateTimeFormat()` resolve to the given zone; the formatter is built before the spy.
const stubResolvedZone = (timeZone: string): void => {
    const format = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC" });
    const options = format.resolvedOptions();
    const resolved: Intl.ResolvedDateTimeFormatOptions = { ...options, timeZone };
    vi.spyOn(format, "resolvedOptions").mockReturnValue(resolved);
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue(format);
};

describe("ZonedDay", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("parts", () => {
        it("reads the wall-clock fields, the weekday and the zone name in Zagreb", () => {
            const day = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Europe/Zagreb");

            expect(day.parts()).toEqual({
                year: 2026,
                month: 10,
                day: 20,
                hour: 23,
                minute: 59,
                second: 59,
                weekday: "Tue",
                zoneName: "CEST"
            });
        });

        it("reads the same instant in New York, Tokyo and UTC", () => {
            const newYork = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "America/New_York").parts();
            const tokyo = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Asia/Tokyo").parts();
            const utc = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "UTC").parts();

            expect(newYork).toMatchObject({ day: 20, hour: 17, minute: 59, weekday: "Tue" });
            expect(newYork.zoneName).toBe(shortZoneName(END_OF_20_OCT_ZAGREB, "America/New_York"));
            expect(tokyo).toMatchObject({ day: 21, hour: 6, minute: 59, weekday: "Wed" });
            expect(tokyo.zoneName).toBe(shortZoneName(END_OF_20_OCT_ZAGREB, "Asia/Tokyo"));
            expect(utc).toMatchObject({ day: 20, hour: 21, minute: 59, weekday: "Tue" });
            expect(utc.zoneName).toBe("UTC");
        });

        it("reads local midnight as hour 0", () => {
            const midnight = ZonedDay.fromInstant("2026-10-19T22:00:00.000Z", "Europe/Zagreb");

            expect(midnight.parts()).toMatchObject({ day: 20, hour: 0, minute: 0, second: 0 });
        });
    });

    describe("offsetMilliseconds (R319)", () => {
        it("is local minus UTC in milliseconds, in summer and in winter", () => {
            const summer = "2026-10-20T12:00:00.000Z";
            const winter = "2026-12-01T12:00:00.000Z";

            expect(ZonedDay.fromInstant(summer, "Europe/Zagreb").offsetMilliseconds()).toBe(
                2 * HOUR
            );
            expect(ZonedDay.fromInstant(winter, "Europe/Zagreb").offsetMilliseconds()).toBe(
                1 * HOUR
            );
            expect(ZonedDay.fromInstant(summer, "America/New_York").offsetMilliseconds()).toBe(
                -4 * HOUR
            );
            expect(ZonedDay.fromInstant(winter, "America/New_York").offsetMilliseconds()).toBe(
                -5 * HOUR
            );
            expect(ZonedDay.fromInstant(summer, "Asia/Tokyo").offsetMilliseconds()).toBe(9 * HOUR);
            expect(ZonedDay.fromInstant(summer, "UTC").offsetMilliseconds()).toBe(0);
        });

        it("truncates the instant to its whole second, so .999 has the offset of the same second", () => {
            const withMilliseconds = ZonedDay.fromInstant(
                "2026-10-20T21:59:59.999Z",
                "Europe/Zagreb"
            );
            const wholeSecond = ZonedDay.fromInstant("2026-10-20T21:59:59.000Z", "Europe/Zagreb");
            const newYork = ZonedDay.fromInstant("2026-10-20T21:59:59.999Z", "America/New_York");

            expect(withMilliseconds.offsetMilliseconds()).toBe(wholeSecond.offsetMilliseconds());
            expect(withMilliseconds.offsetMilliseconds()).toBe(2 * HOUR);
            expect(newYork.offsetMilliseconds()).toBe(-4 * HOUR);
        });

        it("changes at the DST end in Zagreb and in New York", () => {
            const beforeZagreb = ZonedDay.fromInstant("2026-10-25T00:59:59.999Z", "Europe/Zagreb");
            const afterZagreb = ZonedDay.fromInstant("2026-10-25T01:00:00.000Z", "Europe/Zagreb");
            const beforeNewYork = ZonedDay.fromInstant(
                "2026-11-01T05:59:59.999Z",
                "America/New_York"
            );
            const afterNewYork = ZonedDay.fromInstant(
                "2026-11-01T06:00:00.000Z",
                "America/New_York"
            );

            expect(beforeZagreb.offsetMilliseconds()).toBe(2 * HOUR);
            expect(afterZagreb.offsetMilliseconds()).toBe(1 * HOUR);
            expect(beforeNewYork.offsetMilliseconds()).toBe(-4 * HOUR);
            expect(afterNewYork.offsetMilliseconds()).toBe(-5 * HOUR);
        });
    });

    describe("localDate (R319)", () => {
        it("is the yyyy-MM-dd of the instant in the zone", () => {
            const instant = "2026-10-20T21:59:59.999Z";

            expect(ZonedDay.fromInstant(instant, "Europe/Zagreb").localDate()).toBe("2026-10-20");
            expect(ZonedDay.fromInstant(instant, "America/New_York").localDate()).toBe(
                "2026-10-20"
            );
            expect(ZonedDay.fromInstant(instant, "Asia/Tokyo").localDate()).toBe("2026-10-21");
            expect(ZonedDay.fromInstant(instant, "UTC").localDate()).toBe("2026-10-20");
        });

        it("counts local midnight to the new day and pads month and day", () => {
            const midnight = ZonedDay.fromInstant("2026-10-19T22:00:00.000Z", "Europe/Zagreb");
            const beforeMidnight = ZonedDay.fromInstant(
                "2026-10-19T21:59:59.999Z",
                "Europe/Zagreb"
            );
            const padded = ZonedDay.fromInstant("2026-03-04T12:00:00.000Z", "UTC");

            expect(midnight.localDate()).toBe("2026-10-20");
            expect(beforeMidnight.localDate()).toBe("2026-10-19");
            expect(padded.localDate()).toBe("2026-03-04");
        });
    });

    describe("today (R319)", () => {
        it("is today in the zone, not in UTC", () => {
            const now = Date.parse("2026-10-19T22:30:00.000Z");

            expect(ZonedDay.today("Europe/Zagreb", now).localDate()).toBe("2026-10-20");
            expect(ZonedDay.today("Asia/Tokyo", now).localDate()).toBe("2026-10-20");
            expect(ZonedDay.today("America/New_York", now).localDate()).toBe("2026-10-19");
            expect(ZonedDay.today("UTC", now).localDate()).toBe("2026-10-19");
        });
    });

    describe("fromLocalDate", () => {
        it("keeps the local date in every zone", () => {
            const zones = [
                "Europe/Zagreb",
                "America/New_York",
                "Asia/Tokyo",
                "UTC",
                "Pacific/Kiritimati"
            ];

            for (const zone of zones) {
                expect(ZonedDay.fromLocalDate("2026-10-25", zone).localDate()).toBe("2026-10-25");
            }
        });
    });

    describe("midnight (R337)", () => {
        it("is local midnight of the day in the browser", () => {
            const date = ZonedDay.fromLocalDate("2026-10-20", "UTC").midnight();

            expect(date.getFullYear()).toBe(2026);
            expect(date.getMonth()).toBe(9);
            expect(date.getDate()).toBe(20);
            expect(date.getHours()).toBe(0);
            expect(date.getMinutes()).toBe(0);
            expect(date.getSeconds()).toBe(0);
            expect(date.getMilliseconds()).toBe(0);
        });

        it("reads the first and the last day of a year", () => {
            const first = ZonedDay.fromLocalDate("2027-01-01", "UTC").midnight();
            const last = ZonedDay.fromLocalDate("2026-12-31", "UTC").midnight();

            expect(first.getFullYear()).toBe(2027);
            expect(first.getMonth()).toBe(0);
            expect(first.getDate()).toBe(1);
            expect(last.getMonth()).toBe(11);
            expect(last.getDate()).toBe(31);
        });
    });

    describe("endOfDay (R319, D179)", () => {
        it("is 23:59:59.999 of the picked day in the zone, as UTC", () => {
            const endOf = (date: string, zone: string): string => {
                return ZonedDay.fromLocalDate(date, zone).endOfDay();
            };

            expect(endOf("2026-10-20", "Europe/Zagreb")).toBe("2026-10-20T21:59:59.999Z");
            expect(endOf("2026-10-20", "Asia/Tokyo")).toBe("2026-10-20T14:59:59.999Z");
            expect(endOf("2026-10-20", "UTC")).toBe("2026-10-20T23:59:59.999Z");
            expect(endOf("2026-10-20", "America/New_York")).toBe("2026-10-21T03:59:59.999Z");
        });

        it("uses the offset after the change on a DST end day", () => {
            const zagreb = ZonedDay.fromLocalDate("2026-10-25", "Europe/Zagreb");
            const newYork = ZonedDay.fromLocalDate("2026-11-01", "America/New_York");

            expect(zagreb.endOfDay()).toBe("2026-10-25T22:59:59.999Z");
            expect(newYork.endOfDay()).toBe("2026-11-02T04:59:59.999Z");
        });

        it("uses the offset after the change on a DST start day", () => {
            const zagreb = ZonedDay.fromLocalDate("2026-03-29", "Europe/Zagreb");
            const newYork = ZonedDay.fromLocalDate("2026-03-08", "America/New_York");

            expect(zagreb.endOfDay()).toBe("2026-03-29T21:59:59.999Z");
            expect(newYork.endOfDay()).toBe("2026-03-09T03:59:59.999Z");
        });

        it("uses the later 23:59:59.999 when the clock goes back at local midnight", () => {
            const april = ZonedDay.fromLocalDate("2026-04-04", "America/Santiago");
            const september = ZonedDay.fromLocalDate("2026-09-05", "America/Santiago");

            expect(april.endOfDay()).toBe("2026-04-05T03:59:59.999Z");
            expect(september.endOfDay()).toBe("2026-09-06T03:59:59.999Z");
        });

        it("stays on the picked local day in every zone", () => {
            const zones = ["Europe/Zagreb", "America/New_York", "Asia/Tokyo", "UTC"];

            for (const zone of zones) {
                const endsOn = ZonedDay.fromLocalDate("2026-10-25", zone).endOfDay();

                expect(ZonedDay.fromInstant(endsOn, zone).localDate()).toBe("2026-10-25");
            }
        });
    });

    describe("isPast (R319, QBZ-30)", () => {
        it("is true only for a day before today", () => {
            const now = Date.parse("2026-10-20T10:00:00.000Z");

            expect(ZonedDay.fromLocalDate("2026-10-19", "UTC").isPast(now)).toBe(true);
            expect(ZonedDay.fromLocalDate("2025-12-31", "UTC").isPast(now)).toBe(true);
            expect(ZonedDay.fromLocalDate("2026-10-20", "UTC").isPast(now)).toBe(false);
            expect(ZonedDay.fromLocalDate("2026-10-21", "UTC").isPast(now)).toBe(false);
        });
    });

    describe("formatDate (R339)", () => {
        it("writes d Mon yyyy without padding the day", () => {
            const day = ZonedDay.fromInstant("2026-09-03T12:00:00.000Z", "UTC");

            expect(day.formatDate()).toBe("3 Sep 2026");
        });

        it("uses the fixed three-letter month names", () => {
            MONTHS.forEach((name, index) => {
                const instant = new Date(Date.UTC(2026, index, 1, 12)).toISOString();
                const day = ZonedDay.fromInstant(instant, "UTC");

                expect(day.formatDate()).toBe(`1 ${name} 2026`);
            });
        });
    });

    describe("formatTime", () => {
        it("writes a padded 24-hour HH:mm", () => {
            const morning = ZonedDay.fromInstant("2026-10-20T06:05:00.000Z", "UTC");
            const midnight = ZonedDay.fromInstant("2026-10-20T00:00:00.000Z", "UTC");
            const evening = ZonedDay.fromInstant("2026-10-20T23:59:00.000Z", "UTC");

            expect(morning.formatTime()).toBe("06:05");
            expect(midnight.formatTime()).toBe("00:00");
            expect(evening.formatTime()).toBe("23:59");
        });
    });

    describe("untilLabel (R320, QBZ-95)", () => {
        it("says End of the day when the end is at 23:59 in the viewer's zone", () => {
            const day = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Europe/Zagreb");

            expect(day.untilLabel()).toBe("End of 20 Oct 2026");
        });

        it("writes September as Sep, not as ICU's Sept (R339)", () => {
            const day = ZonedDay.fromInstant("2026-09-03T21:59:59.999Z", "Europe/Zagreb");

            expect(day.untilLabel()).toBe("End of 3 Sep 2026");
        });

        it("writes the date and the time when the end is not at 23:59 in the viewer's zone", () => {
            const newYork = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "America/New_York");
            const tokyo = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Asia/Tokyo");
            const utc = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "UTC");

            expect(newYork.untilLabel()).toBe("20 Oct 2026, 17:59");
            expect(tokyo.untilLabel()).toBe("21 Oct 2026, 06:59");
            expect(utc.untilLabel()).toBe("20 Oct 2026, 21:59");
        });

        it("says End of for any instant in the 23:59 minute and not for 23:58", () => {
            const inMinute = ZonedDay.fromInstant("2026-10-20T21:59:00.000Z", "Europe/Zagreb");
            const before = ZonedDay.fromInstant("2026-10-20T21:58:59.999Z", "Europe/Zagreb");

            expect(inMinute.untilLabel()).toBe("End of 20 Oct 2026");
            expect(before.untilLabel()).toBe("20 Oct 2026, 23:58");
        });

        it("says End of the DST end day for an end picked on that day", () => {
            const zagreb = ZonedDay.fromLocalDate("2026-10-25", "Europe/Zagreb").endOfDay();
            const newYork = ZonedDay.fromLocalDate("2026-11-01", "America/New_York").endOfDay();

            expect(ZonedDay.fromInstant(zagreb, "Europe/Zagreb").untilLabel()).toBe(
                "End of 25 Oct 2026"
            );
            expect(ZonedDay.fromInstant(newYork, "America/New_York").untilLabel()).toBe(
                "End of 1 Nov 2026"
            );
        });
    });

    describe("untilTitle (R320, QBZ-95)", () => {
        it("writes the full time with the short zone name and the IANA zone, without a comma after the weekday", () => {
            const day = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Europe/Zagreb");
            const title = day.untilTitle();

            expect(title).toBe("Tue 20 Oct 2026, 23:59 CEST (Europe/Zagreb)");
            expect(title).not.toContain("Tue,");
        });

        it("shows UTC twice when the zone is the UTC fallback", () => {
            const day = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "UTC");

            expect(day.untilTitle()).toBe("Tue 20 Oct 2026, 21:59 UTC (UTC)");
        });

        it("uses ICU's short zone name for New York and Tokyo", () => {
            const newYorkZone = shortZoneName(END_OF_20_OCT_ZAGREB, "America/New_York");
            const tokyoZone = shortZoneName(END_OF_20_OCT_ZAGREB, "Asia/Tokyo");
            const newYork = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "America/New_York");
            const tokyo = ZonedDay.fromInstant(END_OF_20_OCT_ZAGREB, "Asia/Tokyo");

            expect(newYork.untilTitle()).toBe(
                `Tue 20 Oct 2026, 17:59 ${newYorkZone} (America/New_York)`
            );
            expect(tokyo.untilTitle()).toBe(`Wed 21 Oct 2026, 06:59 ${tokyoZone} (Asia/Tokyo)`);
        });

        it("writes September as Sep (R339)", () => {
            const day = ZonedDay.fromInstant("2026-09-03T21:59:59.999Z", "Europe/Zagreb");

            expect(day.untilTitle()).toBe("Thu 3 Sep 2026, 23:59 CEST (Europe/Zagreb)");
        });
    });

    describe("resolveEndsOn (R319, D124)", () => {
        it("keeps the stored instant exactly when the date is unchanged, even if it is not at the end of a day", () => {
            const stored = "2026-10-20T15:00:00.000Z";

            const result = ZonedDay.resolveEndsOn({
                pickedDate: "2026-10-20",
                originalDate: "2026-10-20",
                originalEndsOn: stored,
                timeZone: "Europe/Zagreb"
            });

            expect(result).toBe(stored);
        });

        it("is null when the date was cleared", () => {
            const result = ZonedDay.resolveEndsOn({
                pickedDate: null,
                originalDate: "2026-10-20",
                originalEndsOn: "2026-10-20T21:59:59.999Z",
                timeZone: "Europe/Zagreb"
            });

            expect(result).toBeNull();
        });

        it("is null when there was no date and none is picked", () => {
            const result = ZonedDay.resolveEndsOn({
                pickedDate: null,
                originalDate: null,
                originalEndsOn: null,
                timeZone: "Europe/Zagreb"
            });

            expect(result).toBeNull();
        });

        it("is the end of the newly picked day in the zone when the date changed", () => {
            const result = ZonedDay.resolveEndsOn({
                pickedDate: "2026-10-21",
                originalDate: "2026-10-20",
                originalEndsOn: "2026-10-20T15:00:00.000Z",
                timeZone: "Europe/Zagreb"
            });

            expect(result).toBe("2026-10-21T21:59:59.999Z");
        });

        it("is the end of the picked day for a new entry", () => {
            const result = ZonedDay.resolveEndsOn({
                pickedDate: "2026-11-01",
                originalDate: null,
                originalEndsOn: null,
                timeZone: "America/New_York"
            });

            expect(result).toBe("2026-11-02T04:59:59.999Z");
        });
    });

    describe("resolveViewerTimeZone (R319)", () => {
        it("returns the zone the browser resolves", () => {
            stubResolvedZone("Europe/Zagreb");

            expect(ZonedDay.resolveViewerTimeZone()).toBe("Europe/Zagreb");
        });

        it("returns UTC when the browser resolves an empty zone", () => {
            stubResolvedZone("");

            expect(ZonedDay.resolveViewerTimeZone()).toBe("UTC");
        });

        it("returns UTC when Intl throws", () => {
            vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
                throw new RangeError("Incorrect locale information provided");
            });

            expect(ZonedDay.resolveViewerTimeZone()).toBe("UTC");
        });
    });
});
