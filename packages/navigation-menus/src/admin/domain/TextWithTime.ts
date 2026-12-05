/** A text with a relative time inside: views render `before <TimeAgo datetime={time} /> after`. */
export interface TextWithTime {
    before: string;
    /** An ISO timestamp; null renders no time. */
    time: string | null;
    after: string;
}
