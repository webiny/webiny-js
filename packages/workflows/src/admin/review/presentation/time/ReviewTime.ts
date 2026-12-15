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

    static timeOfDay(date: Date): string {
        const hours = ReviewTime.pad(date.getHours());
        const minutes = ReviewTime.pad(date.getMinutes());
        return `${hours}:${minutes}`;
    }

    static startOfDay(date: Date): number {
        const year = date.getFullYear();
        const month = date.getMonth();
        const day = date.getDate();
        const midnight = new Date(year, month, day);
        return midnight.getTime();
    }

    static lastChange(isoDate: string, now: Date): string {
        const changed = new Date(isoDate);
        const elapsed = now.getTime() - changed.getTime();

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

        const startOfNow = ReviewTime.startOfDay(now);
        const startOfChanged = ReviewTime.startOfDay(changed);
        const days = Math.round((startOfNow - startOfChanged) / ReviewTime.DAY);
        if (days <= 1) {
            return "Yesterday";
        }
        return `${days} days ago`;
    }

    static formatted(iso: string, now: Date): string {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) {
            return "";
        }
        const time = ReviewTime.timeOfDay(date);
        const startOfNow = ReviewTime.startOfDay(now);
        const startOfDate = ReviewTime.startOfDay(date);
        const days = Math.round((startOfNow - startOfDate) / ReviewTime.DAY);

        if (days === 0) {
            return time;
        }
        if (days === 1) {
            return `Yesterday ${time}`;
        }

        const day = `${date.getDate()} ${ReviewTime.MONTHS[date.getMonth()]}`;
        if (date.getFullYear() === now.getFullYear()) {
            return `${day}, ${time}`;
        }
        return `${day} ${date.getFullYear()}, ${time}`;
    }

    static full(iso: string): string {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) {
            return "";
        }
        const formatted = ReviewTime.FULL_FORMAT.format(date);
        return formatted.replace(",", "");
    }

    private static pad(value: number): string {
        return String(value).padStart(2, "0");
    }
}
