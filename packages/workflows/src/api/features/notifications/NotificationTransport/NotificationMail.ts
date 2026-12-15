import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import type { NotificationTransport } from "./abstractions.js";

/** The two bodies of a notification e-mail. */
export interface NotificationMailBodies {
    text: string;
    html: string;
}

/** One row of the details table: a fixed label and a one-line value. */
interface NotificationMailRow {
    label: string;
    value: string;
}

export class NotificationMail {
    private static readonly GREETING = "Hi,";

    // Plain inline CSS: e-mail clients ignore style sheets. Neutral greys only.
    private static readonly TEXT_COLOR = "#333333";
    private static readonly MUTED_COLOR = "#6b6b6b";
    private static readonly BOX_COLOR = "#f5f5f5";
    private static readonly FONT_FAMILY =
        "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
    private static readonly CONTAINER_STYLE = `${NotificationMail.FONT_FAMILY}max-width:640px;margin:0 auto;padding:24px;background:#ffffff;color:${NotificationMail.TEXT_COLOR};font-size:16px;line-height:1.5;`;
    private static readonly PARAGRAPH_STYLE = `${NotificationMail.FONT_FAMILY}margin:0 0 16px 0;color:${NotificationMail.TEXT_COLOR};font-size:16px;line-height:1.5;`;
    private static readonly TABLE_STYLE = `${NotificationMail.FONT_FAMILY}width:100%;border-collapse:separate;border-spacing:0 4px;margin:0 0 24px 0;padding:12px 16px;background:${NotificationMail.BOX_COLOR};border-radius:8px;font-size:14px;line-height:1.5;`;
    private static readonly LABEL_STYLE = `${NotificationMail.FONT_FAMILY}width:120px;padding:0;color:${NotificationMail.MUTED_COLOR};vertical-align:top;`;
    private static readonly VALUE_STYLE = `${NotificationMail.FONT_FAMILY}padding:0;color:${NotificationMail.TEXT_COLOR};vertical-align:top;`;
    private static readonly BUTTON_WRAPPER_STYLE = "margin:0 0 24px 0;";
    private static readonly BUTTON_STYLE = `${NotificationMail.FONT_FAMILY}display:inline-block;padding:10px 16px;border-radius:4px;background:#333333;color:#ffffff;font-size:14px;line-height:1.5;text-decoration:none;`;
    private static readonly FOOTER_STYLE = `${NotificationMail.FONT_FAMILY}margin:0;color:${NotificationMail.MUTED_COLOR};font-size:14px;line-height:1.5;`;

    // The text and HTML bodies of a notification e-mail: a greeting, the message, the details
    // table, the link as a button and the footer. Every value in the HTML is escaped; the text
    // part mirrors the HTML as lines. Parts the message does not carry are left out.
    static render(message: NotificationTransport.Message): NotificationMailBodies {
        const rows = message.details ? NotificationMail.rowsOf(message.details) : [];
        const footer = message.footer?.trim() ?? "";
        const greeting = NotificationMail.GREETING;
        const paragraph = NotificationMail.PARAGRAPH_STYLE;
        const body = NotificationMail.escapeHtml(message.body).replace(/\n/g, "<br/>");

        const textParts: string[] = [greeting, message.body];
        const htmlParts: string[] = [
            `<p style="${paragraph}">${NotificationMail.escapeHtml(greeting)}</p>`,
            `<p style="${paragraph}">${body}</p>`
        ];

        if (rows.length > 0) {
            textParts.push(rows.map(row => `${row.label}: ${row.value}`).join("\n"));
            const htmlRows = rows.map(row => {
                const label = NotificationMail.escapeHtml(row.label);
                const value = NotificationMail.escapeHtml(row.value);
                return `<tr><td style="${NotificationMail.LABEL_STYLE}">${label}</td><td style="${NotificationMail.VALUE_STYLE}">${value}</td></tr>`;
            });
            htmlParts.push(
                `<table role="presentation" style="${NotificationMail.TABLE_STYLE}">${htmlRows.join("")}</table>`
            );
        }

        if (message.url !== null) {
            textParts.push(`${message.linkLabel}: ${message.url}`);
            const url = NotificationMail.escapeHtml(message.url);
            const linkLabel = NotificationMail.escapeHtml(message.linkLabel);
            htmlParts.push(
                `<div style="${NotificationMail.BUTTON_WRAPPER_STYLE}"><a href="${url}" style="${NotificationMail.BUTTON_STYLE}">${linkLabel}</a></div>`
            );
        }

        if (footer !== "") {
            textParts.push(footer);
            htmlParts.push(
                `<p style="${NotificationMail.FOOTER_STYLE}">${NotificationMail.escapeHtml(footer)}</p>`
            );
        }

        const html = `<div style="${NotificationMail.CONTAINER_STYLE}">${htmlParts.join("")}</div>`;
        return { text: textParts.join("\n\n"), html };
    }

    // Escapes the five characters that matter in HTML text and attribute values. The ampersand goes
    // first so the other replacements are not escaped twice.
    static escapeHtml(value: string): string {
        return value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    private static rowsOf(details: NotificationTransport.MessageDetails): NotificationMailRow[] {
        const contentTitle = NotificationMessages.toSingleLine(details.contentTitle);
        const contentType =
            details.contentType === null
                ? ""
                : NotificationMessages.toSingleLine(details.contentType);
        let content = `${contentType} · ${contentTitle}`;
        if (contentType === "") {
            content = contentTitle;
        }
        return [
            { label: "Content", value: content },
            {
                label: "Step",
                value: `${details.stepNumber} of ${details.stepCount} · ${NotificationMessages.toSingleLine(details.stepTitle)}`
            },
            { label: "Requested by", value: NotificationMessages.toSingleLine(details.requester) }
        ];
    }
}
