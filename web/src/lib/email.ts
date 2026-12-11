type SendStudentOtpEmailInput = {
  to: string;
  displayName: string;
  handle: string | null;
  universityName: string;
  otp: string;
  expiresMinutes: number;
};

export type SendEmailResult =
  | { ok: true; provider: "resend" | "brevo" | "dev_console" }
  | { ok: false; error: string };

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolvePublicSiteUrl(): { url: string; displayHost: string } {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && raw.startsWith("https://") && !raw.includes("localhost")) {
    const clean = raw.replace(/\/+$/, "");
    return {
      url: clean,
      displayHost: clean.replace(/^https?:\/\//, ""),
    };
  }
  return {
    url: "https://uni-me.aw1.workers.dev",
    displayHost: "uni-me.aw1.workers.dev",
  };
}

function buildOtpEmailContent(input: SendStudentOtpEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const safeName = escapeHtml(input.displayName || "Student");
  const safeUni = escapeHtml(input.universityName);
  const safeOtp = escapeHtml(input.otp);
  const handleSuffix = input.handle ? ` (@${escapeHtml(input.handle)})` : "";
  const expiryLabel = `${input.expiresMinutes} minutes`;
  const year = new Date().getFullYear();
  const { url: siteUrl, displayHost } = resolvePublicSiteUrl();
  const logoUrl = `${siteUrl}/logo.png`;

  const subject = `${input.otp} is your UniMe verification code`;

  const text = [
    `Verify your UniMe student email`,
    "",
    `Hi ${input.displayName || "Student"},`,
    `Enter the code below on UniMe to verify your ${input.universityName} student email${input.handle ? ` (@${input.handle})` : ""}:`,
    "",
    `  ${input.otp}`,
    "",
    `If you did not request this verification, you can safely ignore this email. This code expires in ${expiryLabel} and works only once.`,
    "",
    `Never share this code with anyone. UniMe will never ask you for it.`,
    "",
    `UniMe — Student platform for university students in Sri Lanka.`,
    `${siteUrl}/`,
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Verify your UniMe student email</title>
<style>
  body { margin: 0; padding: 0; background: #F4F6F5; }
  @media (max-width: 600px) {
    .outer { padding: 20px 12px !important; }
    .card { padding: 34px 22px !important; }
    .h1 { font-size: 22px !important; }
    .code { font-size: 32px !important; letter-spacing: 6px !important; padding-left: 6px !important; }
  }
  @media (prefers-color-scheme: dark) {
    body, .bg { background: #081311 !important; }
    .card { background: #0F211D !important; border-color: #1D3831 !important; }
    .ink { color: #EDF6F2 !important; }
    .bodycopy { color: #B9CCC5 !important; }
    .muted { color: #7F9B91 !important; }
    .codebox { background: #081311 !important; border-color: #1D3831 !important; }
    .code { color: #34D399 !important; }
    .rule { border-color: #1D3831 !important; }
    .link { color: #9BB4AC !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#F4F6F5;">

<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
  ${safeOtp} is your UniMe verification code. Expires in ${expiryLabel}.
</div>

<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6F5;">
  <tr>
    <td class="outer" align="center" style="padding:40px 16px;">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td class="card" align="center" style="background:#FFFFFF;border:1px solid #E4EBE7;border-radius:16px;padding:48px 44px 40px 44px;font-family:Geist,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

            <!-- Centered Logo Lockup -->
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 28px auto;">
              <tr>
                <td width="34" height="34" align="center" valign="middle" style="width:34px;height:34px;background:#34D399;color:#051C17;font-weight:700;font-size:18px;border-radius:9px;overflow:hidden;font-family:Geist,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                  <img src="${logoUrl}" width="34" height="34" alt="U" style="display:block;width:34px;height:34px;border:0;border-radius:9px;">
                </td>
                <td class="ink" style="padding-left:10px;font-weight:700;font-size:22px;letter-spacing:-0.5px;color:#0F2A25;font-family:Geist,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">UniMe</td>
              </tr>
            </table>

            <!-- Heading -->
            <h1 class="h1 ink" style="margin:0 0 14px 0;font-size:24px;line-height:1.25;letter-spacing:-0.5px;font-weight:700;color:#0F2A25;text-align:center;">
              Verify your UniMe student email
            </h1>

            <!-- Intro -->
            <p class="bodycopy" style="margin:0 auto 28px auto;max-width:420px;font-size:15px;line-height:1.6;color:#3A524A;text-align:center;">
              Hi ${safeName}, enter the code below in the browser window where you started verifying your <strong>${safeUni}</strong> account${handleSuffix}.
            </p>

            <!-- Centered Code Box (one-click select) -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 10px auto;">
              <tr>
                <td class="codebox" align="center" style="background:#F2F5F4;border:1px solid #E4EBE7;border-radius:12px;padding:28px 16px;">
                  <span class="code" style="display:inline-block;font-family:'Geist Mono',ui-monospace,'SF Mono',Menlo,Consolas,'Courier New',monospace;font-size:36px;line-height:1;font-weight:700;letter-spacing:8px;padding-left:8px;color:#0F2A25;user-select:all;-webkit-user-select:all;-moz-user-select:all;">${safeOtp}</span>
                </td>
              </tr>
            </table>

            <p class="muted" style="margin:0 0 24px 0;font-size:12px;line-height:1.4;color:#738B82;text-align:center;">
              Click or tap the code above to select and copy it.
            </p>

            <!-- Disregard + Expiry -->
            <p class="muted" style="margin:0 auto 32px auto;max-width:410px;font-size:13.5px;line-height:1.6;color:#627A72;text-align:center;">
              If you did not attempt to verify your student email, you can safely disregard this message. The code remains active for <strong>${expiryLabel}</strong> and works only once. Never share it with anyone.
            </p>

            <!-- Divider -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:340px;margin:0 auto 24px auto;">
              <tr>
                <td class="rule" style="border-top:1px solid #E6ECE9;font-size:0;line-height:0;">&nbsp;</td>
              </tr>
            </table>

            <!-- Footer -->
            <p class="muted" style="margin:0 0 12px 0;font-size:13px;line-height:1.5;color:#627A72;text-align:center;">
              UniMe, the student platform for university students in Sri Lanka.
            </p>

            <p class="muted" style="margin:0 0 14px 0;font-size:12.5px;line-height:1.5;color:#738B82;text-align:center;">
              <a class="link" href="${siteUrl}/" style="color:#627A72;text-decoration:none;">${displayHost}</a>
              &nbsp;&middot;&nbsp;
              <a class="link" href="${siteUrl}/about" style="color:#627A72;text-decoration:none;">About</a>
              &nbsp;&middot;&nbsp;
              <a class="link" href="${siteUrl}/contact" style="color:#627A72;text-decoration:none;">Contact</a>
            </p>

            <p class="muted" style="margin:0;font-size:12px;line-height:1.5;color:#8BA199;text-align:center;">
              &copy; ${year} UniMe. All rights reserved.
            </p>

          </td>
        </tr>
      </table>

    </td>
  </tr>
</table>
</body>
</html>`;

  return { subject, text, html };
}

export function isStudentOtpEmailConfigured(): boolean {
  const from = process.env.EMAIL_FROM?.trim();
  const hasProvider = Boolean(
    process.env.RESEND_API_KEY?.trim() || process.env.BREVO_API_KEY?.trim()
  );
  if (from && hasProvider) return true;
  return process.env.NODE_ENV !== "production";
}

export async function sendStudentVerificationOtpEmail(
  input: SendStudentOtpEmailInput
): Promise<SendEmailResult> {
  const fromEmail = process.env.EMAIL_FROM?.trim();
  const fromName = process.env.EMAIL_FROM_NAME?.trim() || "UniMe";
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();

  const { subject, text, html } = buildOtpEmailContent(input);

  // 1. Resend (preferred automatically if configured with verified custom domain)
  if (resendKey && fromEmail) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [input.to],
          subject,
          text,
          html,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.error("Resend OTP send failed:", res.status, errBody.slice(0, 300));
        return {
          ok: false,
          error: "Could not send verification email right now. Please try again.",
        };
      }

      return { ok: true, provider: "resend" };
    } catch (err) {
      console.error("Resend request error:", err);
      return {
        ok: false,
        error: "Email delivery service unreachable. Please try again shortly.",
      };
    }
  }

  // 2. Brevo Transactional Email API v3 (300/day free, works without custom domain)
  if (brevoKey && fromEmail) {
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: input.to, name: input.displayName || "Student" }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.error("Brevo OTP send failed:", res.status, errBody.slice(0, 300));
        return {
          ok: false,
          error:
            "Could not send verification email right now. Check your student email address or try Student ID verification.",
        };
      }

      return { ok: true, provider: "brevo" };
    } catch (err) {
      console.error("Brevo request error:", err);
      return {
        ok: false,
        error: "Email delivery service unreachable. Please try again shortly.",
      };
    }
  }

  // 3. Local development console fallback (never runs in production)
  if (process.env.NODE_ENV !== "production") {
    console.info(
      `\n[UniMe DEV OTP] To: ${input.to} | University: ${input.universityName} | Code: ${input.otp} (expires in ${input.expiresMinutes}m)\n`
    );
    return { ok: true, provider: "dev_console" };
  }

  return {
    ok: false,
    error:
      "Student email OTP delivery is not configured yet. Please verify using your Student ID card instead.",
  };
}
