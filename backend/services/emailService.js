const { getEnv } = require("../config/env");

let customSender = null;

const setEmailSender = (senderFn) => {
    customSender = senderFn;
};

const escapeHtml = (value) =>
    String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

/**
 * Send application status updates over HTTPS via the Resend Email API.
 * Avoids outbound SMTP (blocked on many PaaS providers like Render free tier).
 */
const sendApplicationStatusEmail = async ({ to, studentName, jobTitle, companyName, status }) => {
    const env = getEnv();

    if (customSender) {
        return customSender({ to, studentName, jobTitle, companyName, status });
    }

    if (!env.RESEND_API_KEY) {
        if (env.NODE_ENV !== "test") {
            console.info(
                `[EMAIL SKIPPED] RESEND_API_KEY not configured. Would notify ${to} about ${jobTitle} -> ${status}`
            );
        }
        return { sent: false, reason: "RESEND_API_KEY not configured" };
    }

    const safeName = escapeHtml(studentName);
    const safeRole = escapeHtml(jobTitle);
    const safeCompany = escapeHtml(companyName || "Recruiting Company");
    const safeStatus = escapeHtml(status);

    const subject = `Application Update: ${jobTitle} at ${companyName || "CampusFlow Partner"} — ${status}`;
    const text = [
        `Hello ${studentName},`,
        "",
        `Your application status for "${jobTitle}" at ${companyName || "Recruiting Company"} has been updated to: ${status}.`,
        "",
        "Sign in to CampusFlow AI to view your full application timeline and next steps.",
        "",
        "— CampusFlow AI Placement Cell",
    ].join("\n");

    const html = `
        <div style="font-family: Arial, sans-serif; color: #0f172a; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="margin: 0 0 12px; color: #1d4ed8;">CampusFlow AI — Application Update</h2>
            <p style="margin: 0 0 16px;">Hello <strong>${safeName}</strong>,</p>
            <p style="margin: 0 0 16px;">
                Your application for <strong>${safeRole}</strong> at <strong>${safeCompany}</strong> has moved to a new stage:
            </p>
            <div style="display: inline-block; padding: 8px 16px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-weight: bold; margin-bottom: 16px;">
                ${safeStatus}
            </div>
            <p style="margin: 0 0 20px; font-size: 14px; color: #475569;">
                Log in to CampusFlow AI to view details and prepare for any upcoming steps.
            </p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="margin: 0; font-size: 12px; color: #94a3b8;">CampusFlow AI Placement Portal</p>
        </div>
    `;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch(env.RESEND_API_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${env.RESEND_API_KEY}`,
                "Content-Type": "application/json",
            },
            signal: controller.signal,
            body: JSON.stringify({
                from: env.EMAIL_FROM,
                to: [to],
                subject,
                text,
                html,
            }),
        });

        if (!response.ok) {
            if (env.NODE_ENV !== "test") {
                console.error(`[EMAIL ERROR] Email API returned HTTP ${response.status}`);
            }
            return { sent: false, reason: `Email API returned HTTP ${response.status}` };
        }

        const data = await response.json().catch(() => ({}));
        return { sent: true, id: data.id || null };
    } catch (err) {
        const reason = err.name === "AbortError" ? "Email API timed out" : "Email delivery failed";
        if (env.NODE_ENV !== "test") {
            console.error(`[EMAIL ERROR] ${reason}:`, err.message);
        }
        return { sent: false, reason };
    } finally {
        clearTimeout(timeout);
    }
};

module.exports = {
    sendApplicationStatusEmail,
    setEmailSender,
};
