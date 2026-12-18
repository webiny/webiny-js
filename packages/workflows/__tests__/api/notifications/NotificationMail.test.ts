import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NotificationMail } from "~/api/features/notifications/NotificationTransport/NotificationMail.js";

describe("NotificationMail.escapeHtml", () => {
    it("escapes ampersand, angle brackets and both quotes", () => {
        expect(NotificationMail.escapeHtml(`a & b < c > d " e ' f`)).toBe(
            "a &amp; b &lt; c &gt; d &quot; e &#39; f"
        );
    });

    it("escapes the ampersand first, so an entity is not left half-escaped", () => {
        expect(NotificationMail.escapeHtml("&lt;script&gt;")).toBe("&amp;lt;script&amp;gt;");
    });

    it("neutralises a script tag", () => {
        expect(NotificationMail.escapeHtml(`<script>alert("x")</script>`)).toBe(
            "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
        );
    });

    it("keeps newlines and plain text as they are", () => {
        expect(NotificationMail.escapeHtml("one\ntwo")).toBe("one\ntwo");
        expect(NotificationMail.escapeHtml("")).toBe("");
    });
});
