/**
 * The email templates a new organisation starts with.
 *
 * Kept here rather than in the seed script because signup needs them too: a
 * tenant created from the front end would otherwise have no templates, and
 * every application email would be silently skipped.
 */
import { EmailType } from "../generated/client";

export const DEFAULT_EMAIL_TEMPLATES: {
  type: EmailType;
  subject: string;
  body: string;
}[] = [
    {
      type: EmailType.APPLIED,
      subject: "Application Received – {{jobTitle}}",
      body: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">{{companyName}}</p>
    <h1 style="font-size:20px;font-weight:600;color:#111827;margin:0 0 24px;">Application Received</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi {{candidateName}},</p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
      Thank you for applying for the <strong>{{jobTitle}}</strong> position. We've received your application and our team will be in touch with updates.
    </p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 32px;">
      You can track your application status at any time using the link below.
    </p>
    <div style="text-align:center;margin:0 0 32px;">
      <a href="{{statusPageUrl}}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:500;display:inline-block;">
        View Application Status
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">{{companyName}} · Powered by Talentio</p>
  </div>
</body></html>`,
    },
    {
      type: EmailType.SHORTLISTED,
      subject: "Interview invitation – {{jobTitle}}",
      body: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">{{companyName}}</p>
    <h1 style="font-size:20px;font-weight:600;color:#111827;margin:0 0 24px;">Let's talk</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi {{candidateName}},</p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
      We'd like to invite you to an interview for the <strong>{{jobTitle}}</strong> position. Please pick a time that suits you using the button below.
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{{bookingUrl}}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:500;display:inline-block;">
        Book your interview
      </a>
    </div>
    <p style="font-size:13px;color:#6b7280;line-height:1.6;margin:0 0 24px;text-align:center;">
      You can also follow your application at any time on your <a href="{{statusPageUrl}}" style="color:#6b7280;">status page</a>.
    </p>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">{{companyName}} · Powered by Talentio</p>
  </div>
</body></html>`,
    },
    {
      type: EmailType.REJECTED,
      subject: "Update on Your Application – {{jobTitle}}",
      body: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">{{companyName}}</p>
    <h1 style="font-size:20px;font-weight:600;color:#111827;margin:0 0 24px;">Application Update</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi {{candidateName}},</p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
      Thank you for taking the time to apply for the <strong>{{jobTitle}}</strong> position. After careful consideration, we won't be moving forward with your application at this time.
    </p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 32px;">
      We appreciate your interest in {{companyName}} and encourage you to apply for future opportunities.
    </p>
    <div style="text-align:center;margin:0 0 32px;">
      <a href="{{statusPageUrl}}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:500;display:inline-block;">
        View Application Status
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">{{companyName}} · Powered by Talentio</p>
  </div>
</body></html>`,
    },
    {
      type: EmailType.ACCEPTED,
      subject: "Congratulations – Your Application for {{jobTitle}} Has Been Accepted",
      body: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">{{companyName}}</p>
    <h1 style="font-size:20px;font-weight:600;color:#111827;margin:0 0 24px;">Congratulations!</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi {{candidateName}},</p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
      We're thrilled to inform you that your application for <strong>{{jobTitle}}</strong> has been accepted. A member of our team will be reaching out shortly with details on next steps.
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{{statusPageUrl}}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:500;display:inline-block;">
        View Application Status
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">{{companyName}} · Powered by Talentio</p>
  </div>
</body></html>`,
    },
    {
      type: EmailType.DATA_RETENTION_WARNING,
      subject: "Important: Your Application Data Will Be Deleted on {{retentionDate}}",
      body: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;margin:0;padding:40px 16px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;border:1px solid #e5e7eb;padding:40px;">
    <p style="font-size:12px;color:#9ca3af;margin:0 0 20px;text-transform:uppercase;letter-spacing:.05em;">{{companyName}} · Data Privacy Notice</p>
    <h1 style="font-size:20px;font-weight:600;color:#111827;margin:0 0 24px;">Your Data Is Scheduled for Deletion</h1>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi {{candidateName}},</p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
      In accordance with our data retention policy and GDPR obligations, your application data for the <strong>{{jobTitle}}</strong> position — including your CV and personal information — will be permanently deleted on <strong>{{retentionDate}}</strong>.
    </p>
    <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 32px;">
      If you wish to download a copy of your data before it is removed, please follow the instructions on your application status page.
    </p>
    <div style="text-align:center;margin:0 0 32px;">
      <a href="{{statusPageUrl}}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:500;display:inline-block;">
        View Application &amp; Download Data
      </a>
    </div>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 20px;">
    <p style="font-size:12px;color:#9ca3af;margin:0;">{{companyName}} · This notice is sent as a legal GDPR data retention obligation and cannot be opted out of.</p>
  </div>
</body></html>`,
    },
];
