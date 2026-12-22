export class ReviewTime {
    private static readonly MINUTE = 60 * 1000;

    private static readonly HOUR = 60 * ReviewTime.MINUTE;

    private static readonly DAY = 24 * ReviewTime.HOUR;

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

    private static readonly FULL_FORMAT = new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZoneName: "short"
    });

    private constructor(private readonly date: Date) {}

    static parse(iso: string): ReviewTime {
        return new ReviewTime(new Date(iso));
    }

    static fromDate(date: Date): ReviewTime {
        return new ReviewTime(date);
    }

    timeOfDay(): string {
        const hours = ReviewTime.pad(this.date.getHours());
        const minutes = ReviewTime.pad(this.date.getMinutes());
        return `${hours}:${minutes}`;
    }

    lastChange(now: Date): string {
        const elapsed = now.getTime() - this.date.getTime();

        if (Number.isNaN(elapsed)) {
            return "";
        }
        if (elapsed < ReviewTime.MINUTE) {
            return "Just now";
        }
        if (elapsed < ReviewTime.HOUR) {
            return `${Math.floor(elapsed / ReviewTime.MINUTE)} min ago`;
        }
        if (elapsed < ReviewTime.DAY) {
            return `${Math.floor(elapsed / ReviewTime.HOUR)} h ago`;
        }

        const days = this.daysBefore(now);
        if (days <= 1) {
            return "Yesterday";
        }
        return `${days} days ago`;
    }

    formatted(now: Date): string {
        if (Number.isNaN(this.date.getTime())) {
            return "";
        }
        const time = this.timeOfDay();
        const days = this.daysBefore(now);

        if (days === 0) {
            return time;
        }
        if (days === 1) {
            return `Yesterday ${time}`;
        }

        const day = `${this.date.getDate()} ${ReviewTime.MONTHS[this.date.getMonth()]}`;
        if (this.date.getFullYear() === now.getFullYear()) {
            return `${day}, ${time}`;
        }
        return `${day} ${this.date.getFullYear()}, ${time}`;
    }

    full(): string {
        if (Number.isNaN(this.date.getTime())) {
            return "";
        }
        const formatted = ReviewTime.FULL_FORMAT.format(this.date);
        return formatted.replace(",", "");
    }

    private daysBefore(now: Date): number {
        const startOfNow = ReviewTime.fromDate(now).startOfDay();
        const startOfThis = this.startOfDay();
        return Math.round((startOfNow - startOfThis) / ReviewTime.DAY);
    }

    private startOfDay(): number {
        const year = this.date.getFullYear();
        const month = this.date.getMonth();
        const day = this.date.getDate();
        const midnight = new Date(year, month, day);
        return midnight.getTime();
    }

    private static pad(value: number): string {
        return String(value).padStart(2, "0");
    }
}
