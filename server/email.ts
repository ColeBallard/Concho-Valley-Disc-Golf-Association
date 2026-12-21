// Email delivery:
// - On Replit, uses the Resend connector via @replit/connectors-sdk
//   (connection: conn_resend_01KTVWE70MG25SKSZVBGABGTGZ). The SDK handles
//   identity, token refresh, and auth headers automatically.
// - Outside Replit, uses RESEND_API_KEY against the Resend HTTP API.
// - If neither is available, sending is skipped and a warning is logged.
import { ReplitConnectors } from "@replit/connectors-sdk";

const DEFAULT_FROM_ADDRESS = "CVDGA <noreply@cvdga.com>";

type EmailPayload = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

function getFromAddress(): string {
  const from = process.env.EMAIL_FROM?.trim();
  return from || DEFAULT_FROM_ADDRESS;
}

function isRunningOnReplit(): boolean {
  return Boolean(
    process.env.REPL_ID ||
      process.env.REPLIT_DEPLOYMENT ||
      process.env.REPL_SLUG ||
      process.env.REPLIT_DEV_DOMAIN,
  );
}

function getResendApiKey(): string | undefined {
  const key = process.env.RESEND_API_KEY?.trim();
  return key || undefined;
}

export function isEmailConfigured(): boolean {
  return isRunningOnReplit() || Boolean(getResendApiKey());
}

function emailRequestBody(opts: EmailPayload) {
  return JSON.stringify({
    from: getFromAddress(),
    to: [opts.to],
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
}

async function sendViaReplitConnector(opts: EmailPayload) {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("resend", "/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: emailRequestBody(opts),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend API error ${response.status}: ${body}`);
  }
  return response.json();
}

async function sendViaResendApi(opts: EmailPayload) {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: emailRequestBody(opts),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend API error ${response.status}: ${body}`);
  }
  return response.json();
}

async function sendEmail(opts: EmailPayload) {
  if (isRunningOnReplit()) {
    return sendViaReplitConnector(opts);
  }

  if (getResendApiKey()) {
    return sendViaResendApi(opts);
  }

  console.warn(
    `[email] Skipping "${opts.subject}" to ${opts.to}: email is not configured. ` +
      "Set RESEND_API_KEY (and optionally EMAIL_FROM) when self-hosting, " +
      "or run on Replit with the Resend connector.",
  );
  return { skipped: true };
}

export async function sendMembershipConfirmation(opts: {
  to: string;
  fullName: string;
  membershipType: string;
  shirtSize: string;
  familyMembers?: Array<{ name: string; shirtSize: string }>;
}) {
  const typeLabel = opts.membershipType === "family" ? "Family ($15)" : "Individual ($10)";
  const isFamily = opts.membershipType === "family" && opts.familyMembers && opts.familyMembers.length > 0;

  const plainTextLines = [
    `Hi ${opts.fullName},`,
    "",
    "Thank you for submitting your membership application to the Concho Valley Disc Golf Association (CVDGA)!",
    "",
    "Here's a summary of your submission:",
    `  • Name: ${opts.fullName}`,
    `  • Membership Type: ${typeLabel}`,
    `  • Shirt Size: ${opts.shirtSize}`,
  ];

  if (isFamily) {
    plainTextLines.push("");
    plainTextLines.push("Family Members:");
    for (const member of opts.familyMembers!) {
      plainTextLines.push(`  • ${member.name} — Shirt Size: ${member.shirtSize}`);
    }
  }

  plainTextLines.push(
    "",
    "To complete your membership, please find an officer at an upcoming event to pay your dues. You'll receive your free shirt at that time.",
    "",
    "If you have any questions, feel free to reach out to us at cvdga@protonmail.com.",
    "",
    "Welcome to CVDGA — see you on the course!",
    "",
    "— The CVDGA Team",
  );

  const familyMembersHtml = isFamily
    ? `
        <tr>
          <td colspan="2" style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Family Members</td>
        </tr>
        ${opts.familyMembers!.map((m) => `
        <tr>
          <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea; padding-left: 24px;">${m.name}</td>
          <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">Shirt Size: ${m.shirtSize}</td>
        </tr>`).join("")}
      `
    : "";

  await sendEmail({
    to: opts.to,
    subject: "CVDGA Membership Application Received!",
    text: plainTextLines.join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">CVDGA Membership Application</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.fullName}</strong>,</p>
          <p>Thank you for submitting your membership application to the <strong>Concho Valley Disc Golf Association (CVDGA)</strong>!</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; width: 40%; border: 1px solid #d0dcea;">Name</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${opts.fullName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Membership Type</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${typeLabel}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Shirt Size</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${opts.shirtSize}</td>
            </tr>
            ${familyMembersHtml}
          </table>
          <p>To complete your membership, please <strong>find an officer at an upcoming event to pay your dues</strong>. You'll receive your free shirt at that time.</p>
          <p>If you have any questions, feel free to reach out to us at <a href="mailto:cvdga@protonmail.com">cvdga@protonmail.com</a>.</p>
          <p style="margin-top: 24px;">Welcome to CVDGA — see you on the course!</p>
          <p style="color: #555;">— The CVDGA Team</p>
        </div>
      </div>
    `,
  });
}

export async function sendPasswordSetupEmail(opts: {
  to: string;
  username: string;
  setupUrl: string;
}) {
  await sendEmail({
    to: opts.to,
    subject: "Welcome to CVDGA — Set Up Your Password",
    text: [
      `Hi ${opts.username},`,
      "",
      "An account has been created for you on the Concho Valley Disc Golf Association website.",
      "",
      "Click the link below to set your password and activate your account (expires in 24 hours):",
      opts.setupUrl,
      "",
      "— The CVDGA Team",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">Welcome to CVDGA!</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.username}</strong>,</p>
          <p>An account has been created for you on the <strong>Concho Valley Disc Golf Association</strong> website as part of a family membership.</p>
          <p>Click the button below to set your password and activate your account. This link expires in <strong>24 hours</strong>.</p>
          <p style="text-align: center; margin: 32px 0;">
            <a href="${opts.setupUrl}" style="background: #1a5276; color: #fff; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 16px;">Set Up My Password</a>
          </p>
          <p style="font-size: 13px; color: #666;">Or copy and paste this link into your browser:<br><a href="${opts.setupUrl}" style="color: #1a5276;">${opts.setupUrl}</a></p>
          <p style="color: #555;">— The CVDGA Team</p>
        </div>
      </div>
    `,
  });
}

export async function sendLeagueEventReminder(opts: {
  to: string;
  displayName: string;
  eventName: string;
  eventDate: Date;
  leagueName: string;
  courseName?: string | null;
}) {
  const dateStr = opts.eventDate.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
  const timeStr = opts.eventDate.toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });

  await sendEmail({
    to: opts.to,
    subject: `Reminder: ${opts.eventName} is tomorrow!`,
    text: [
      `Hi ${opts.displayName},`,
      "",
      `This is a reminder that ${opts.eventName} (${opts.leagueName}) is happening tomorrow!`,
      "",
      `Date: ${dateStr}`,
      `Time: ${timeStr}`,
      opts.courseName ? `Course: ${opts.courseName}` : "",
      "",
      "See you on the course!",
      "",
      "— The CVDGA Team",
      "",
      "To unsubscribe from event reminders, update your profile settings at cvdga.com/profile",
    ].filter(l => l !== null).join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">⛳ Event Tomorrow!</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.displayName}</strong>,</p>
          <p>This is a friendly reminder that a league event is happening <strong>tomorrow</strong>!</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; width: 35%; border: 1px solid #d0dcea;">Event</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${opts.eventName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">League</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${opts.leagueName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Date</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${dateStr}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Time</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${timeStr}</td>
            </tr>
            ${opts.courseName ? `<tr>
              <td style="padding: 8px 12px; background: #eaf0fb; font-weight: bold; border: 1px solid #d0dcea;">Course</td>
              <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;">${opts.courseName}</td>
            </tr>` : ""}
          </table>
          <p style="margin-top: 24px;">See you on the course!</p>
          <p style="color: #555;">— The CVDGA Team</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
          <p style="font-size: 12px; color: #999;">To unsubscribe from event reminders, <a href="https://cvdga.com/profile" style="color: #1a5276;">update your profile settings</a>.</p>
        </div>
      </div>
    `,
  });
}

export async function sendWeeklyDigest(opts: {
  to: string;
  displayName: string;
  upcomingEvents: Array<{ name: string; date: Date | null; leagueName: string; courseName?: string | null }>;
  recentAnnouncements: Array<{ title: string; content: string }>;
}) {
  if (opts.upcomingEvents.length === 0 && opts.recentAnnouncements.length === 0) return;

  const eventsText = opts.upcomingEvents.map(e => {
    const d = e.date ? e.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "TBD";
    return `  • ${e.name} (${e.leagueName}) — ${d}${e.courseName ? ` @ ${e.courseName}` : ""}`;
  }).join("\n");

  const announcementsText = opts.recentAnnouncements.map(a =>
    `  • ${a.title}`
  ).join("\n");

  const eventsHtml = opts.upcomingEvents.length > 0 ? `
    <h3 style="color: #1a5276; margin-top: 24px;">📅 Upcoming Events</h3>
    <table style="width: 100%; border-collapse: collapse; margin: 8px 0;">
      ${opts.upcomingEvents.map(e => {
        const d = e.date ? e.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "TBD";
        return `<tr>
          <td style="padding: 8px 12px; background: #fff; border: 1px solid #d0dcea;"><strong>${e.name}</strong><br><span style="font-size:13px;color:#555;">${e.leagueName}${e.courseName ? ` · ${e.courseName}` : ""}</span></td>
          <td style="padding: 8px 12px; background: #eaf0fb; border: 1px solid #d0dcea; white-space: nowrap;">${d}</td>
        </tr>`;
      }).join("")}
    </table>
  ` : "";

  const announcementsHtml = opts.recentAnnouncements.length > 0 ? `
    <h3 style="color: #1a5276; margin-top: 24px;">📣 Recent Announcements</h3>
    <ul style="margin: 8px 0; padding-left: 20px;">
      ${opts.recentAnnouncements.map(a => `<li style="margin-bottom: 6px;"><strong>${a.title}</strong></li>`).join("")}
    </ul>
  ` : "";

  await sendEmail({
    to: opts.to,
    subject: "CVDGA Weekly Update",
    text: [
      `Hi ${opts.displayName},`,
      "",
      "Here's your weekly CVDGA update!",
      "",
      opts.upcomingEvents.length > 0 ? "UPCOMING EVENTS:\n" + eventsText : "",
      "",
      opts.recentAnnouncements.length > 0 ? "RECENT ANNOUNCEMENTS:\n" + announcementsText : "",
      "",
      "Visit cvdga.com for more details.",
      "",
      "— The CVDGA Team",
      "",
      "To unsubscribe from weekly updates, update your profile settings at cvdga.com/profile",
    ].filter(l => l !== null).join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">CVDGA Weekly Update</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.displayName}</strong>,</p>
          <p>Here's your weekly update from the Concho Valley Disc Golf Association!</p>
          ${eventsHtml}
          ${announcementsHtml}
          <p style="margin-top: 24px;"><a href="https://cvdga.com" style="background: #1a5276; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Visit CVDGA.com</a></p>
          <p style="color: #555;">— The CVDGA Team</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
          <p style="font-size: 12px; color: #999;">To unsubscribe from weekly updates, <a href="https://cvdga.com/profile" style="color: #1a5276;">update your profile settings</a>.</p>
        </div>
      </div>
    `,
  });
}

export async function sendNewAnnouncementNotification(opts: {
  to: string;
  displayName: string;
  title: string;
  content: string;
}) {
  const preview = opts.content.length > 200 ? opts.content.slice(0, 200) + "…" : opts.content;

  await sendEmail({
    to: opts.to,
    subject: `New CVDGA Announcement: ${opts.title}`,
    text: [
      `Hi ${opts.displayName},`,
      "",
      `A new announcement has been posted on the CVDGA website:`,
      "",
      `"${opts.title}"`,
      "",
      preview,
      "",
      "Visit cvdga.com to read the full announcement.",
      "",
      "— The CVDGA Team",
      "",
      "To unsubscribe from announcement notifications, update your profile settings at cvdga.com/profile",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">📣 New Announcement</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.displayName}</strong>,</p>
          <p>A new announcement has been posted on the CVDGA website:</p>
          <div style="background: #fff; border: 1px solid #d0dcea; border-left: 4px solid #1a5276; padding: 16px 20px; margin: 16px 0; border-radius: 0 6px 6px 0;">
            <h2 style="margin: 0 0 8px 0; font-size: 18px; color: #1a5276;">${opts.title}</h2>
            <p style="margin: 0; color: #444; font-size: 14px;">${preview}</p>
          </div>
          <p style="margin-top: 20px;"><a href="https://cvdga.com" style="background: #1a5276; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Read Full Announcement</a></p>
          <p style="color: #555;">— The CVDGA Team</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
          <p style="font-size: 12px; color: #999;">To unsubscribe from announcement notifications, <a href="https://cvdga.com/profile" style="color: #1a5276;">update your profile settings</a>.</p>
        </div>
      </div>
    `,
  });
}

export async function sendNewForumThreadNotification(opts: {
  to: string;
  displayName: string;
  threadTitle: string;
  authorName: string;
  threadId: number;
}) {
  await sendEmail({
    to: opts.to,
    subject: `New Forum Thread: ${opts.threadTitle}`,
    text: [
      `Hi ${opts.displayName},`,
      "",
      `A new forum thread has been posted on the CVDGA website by ${opts.authorName}:`,
      "",
      `"${opts.threadTitle}"`,
      "",
      "Visit cvdga.com/forums to join the conversation.",
      "",
      "— The CVDGA Team",
      "",
      "To unsubscribe from forum thread notifications, update your profile settings at cvdga.com/profile",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">💬 New Forum Thread</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.displayName}</strong>,</p>
          <p>A new thread has been posted on the CVDGA forums by <strong>${opts.authorName}</strong>:</p>
          <div style="background: #fff; border: 1px solid #d0dcea; border-left: 4px solid #1a5276; padding: 16px 20px; margin: 16px 0; border-radius: 0 6px 6px 0;">
            <h2 style="margin: 0; font-size: 18px; color: #1a5276;">${opts.threadTitle}</h2>
          </div>
          <p style="margin-top: 20px;"><a href="https://cvdga.com/forums/${opts.threadId}" style="background: #1a5276; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Join the Conversation</a></p>
          <p style="color: #555;">— The CVDGA Team</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
          <p style="font-size: 12px; color: #999;">To unsubscribe from forum thread notifications, <a href="https://cvdga.com/profile" style="color: #1a5276;">update your profile settings</a>.</p>
        </div>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(opts: {
  to: string;
  username: string;
  resetUrl: string;
}) {
  await sendEmail({
    to: opts.to,
    subject: "CVDGA Password Reset Request",
    text: [
      `Hi ${opts.username},`,
      "",
      "We received a request to reset your CVDGA account password.",
      "",
      "Click the link below to reset your password (expires in 1 hour):",
      opts.resetUrl,
      "",
      "If you did not request a password reset, you can safely ignore this email.",
      "",
      "— The CVDGA Team",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #222;">
        <div style="background: #1a5276; padding: 24px 32px; border-radius: 8px 8px 0 0;">
          <h1 style="color: #fff; margin: 0; font-size: 22px;">CVDGA Password Reset</h1>
        </div>
        <div style="background: #f9f9f9; padding: 24px 32px; border-radius: 0 0 8px 8px; border: 1px solid #ddd; border-top: none;">
          <p>Hi <strong>${opts.username}</strong>,</p>
          <p>We received a request to reset your CVDGA account password.</p>
          <p>Click the button below to reset your password. This link expires in <strong>1 hour</strong>.</p>
          <p style="text-align: center; margin: 32px 0;">
            <a href="${opts.resetUrl}" style="background: #1a5276; color: #fff; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: bold; font-size: 16px;">Reset My Password</a>
          </p>
          <p style="font-size: 13px; color: #666;">Or copy and paste this link into your browser:<br><a href="${opts.resetUrl}" style="color: #1a5276;">${opts.resetUrl}</a></p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;">
          <p style="font-size: 13px; color: #888;">If you did not request a password reset, you can safely ignore this email. Your password will not change.</p>
          <p style="color: #555;">— The CVDGA Team</p>
        </div>
      </div>
    `,
  });
}
