import type { PublishIssue } from "../../../shared/errors.js";

export function describeIssues(issues: PublishIssue[]) {
    return issues.map(issue => `${issue.title}: ${issue.details.join(" ")}`).join(" | ");
}
