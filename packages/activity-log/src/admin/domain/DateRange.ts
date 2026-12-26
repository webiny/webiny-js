/**
 * When a span of activity happened: "1–2 Sep", "28 Aug", "28 Aug – 2 Sep".
 *
 * Without the year: a timeline is read newest first and the year is almost always this one, and
 * each row carries a full timestamp of its own.
 */
export class DateRange {
    private static readonly MONTHS = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec"
    ];

    private constructor(
        private readonly from: Date,
        private readonly to: Date
    ) {}

    static between(earliest: string, latest: string): DateRange {
        return new DateRange(new Date(earliest), new Date(latest));
    }

    /** Empty when either end isn't a valid timestamp. */
    toString(): string {
        if (Number.isNaN(this.from.getTime()) || Number.isNaN(this.to.getTime())) {
            return "";
        }

        const fromDay = this.from.getDate();
        const toDay = this.to.getDate();
        const fromMonth = DateRange.MONTHS[this.from.getMonth()]!;
        const toMonth = DateRange.MONTHS[this.to.getMonth()]!;

        if (fromDay === toDay && fromMonth === toMonth) {
            return `${toDay} ${toMonth}`;
        }

        if (fromMonth === toMonth) {
            return `${fromDay}–${toDay} ${toMonth}`;
        }

        return `${fromDay} ${fromMonth} – ${toDay} ${toMonth}`;
    }
}
