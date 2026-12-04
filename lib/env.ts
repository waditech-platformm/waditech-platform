import { z } from "zod";

/** Validated server/public environment. Fails fast with a readable message. */
const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  // "manual" = payment tickets (CliQ, bank transfer, cash, e-wallet) confirmed by staff in /admin/payments
  PAYMENTS_PROVIDER: z.enum(["manual", "sandbox", "hyperpay"]).default("manual"),
  // true only for local development and CI (seeded demo data); see lib/visibility.ts
  SHOW_TEST_DATA: z.enum(["true", "false"]).default("false"),
  PAYMENTS_SANDBOX_SECRET: z.string().min(16).optional(),
  HYPERPAY_BASE_URL: z.string().url().default("https://eu-test.oppwa.com"),
  HYPERPAY_ACCESS_TOKEN: z.string().optional(),
  HYPERPAY_ENTITY_ID_VISA_MASTER: z.string().optional(),
  HYPERPAY_LIVE_ENABLED: z.enum(["true", "false"]).default("false"),
  AI_PROVIDER: z.enum(["local", "anthropic", "openai"]).default("local"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  AI_PAID_ENABLED: z.enum(["true", "false"]).default("false"),
  DEV_MAIL_URL: z.string().url().optional(),
  EMAIL_PROVIDER: z.enum(["none", "smtp", "resend"]).default("none"),
  EMAIL_FROM: z.string().min(3).optional(),
  SMTP_URL: z.string().regex(/^smtps?:\/\//, "smtp url").optional(),
  RESEND_API_KEY: z.string().min(10).optional(),
  CRON_SECRET: z.string().min(16).optional(),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;
export function env(): Env {
  if (cached) return cached;
  // Treat empty values (e.g. a variable saved blank in the hosting dashboard) as "not set".
  const v = (k: string) => {
    const x = process.env[k];
    return x === undefined || x.trim() === "" ? undefined : x.trim();
  };
  const parsed = schema.safeParse({
    NEXT_PUBLIC_SITE_URL: v("NEXT_PUBLIC_SITE_URL"),
    NEXT_PUBLIC_SUPABASE_URL: v("NEXT_PUBLIC_SUPABASE_URL"),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: v("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    SUPABASE_SERVICE_ROLE_KEY: v("SUPABASE_SERVICE_ROLE_KEY"),
    APP_ENV: v("APP_ENV"),
    PAYMENTS_PROVIDER: v("PAYMENTS_PROVIDER"),
    PAYMENTS_SANDBOX_SECRET: v("PAYMENTS_SANDBOX_SECRET"),
    HYPERPAY_BASE_URL: v("HYPERPAY_BASE_URL"),
    HYPERPAY_ACCESS_TOKEN: v("HYPERPAY_ACCESS_TOKEN"),
    HYPERPAY_ENTITY_ID_VISA_MASTER: v("HYPERPAY_ENTITY_ID_VISA_MASTER"),
    HYPERPAY_LIVE_ENABLED: v("HYPERPAY_LIVE_ENABLED"),
    AI_PROVIDER: v("AI_PROVIDER"),
    AI_API_KEY: v("AI_API_KEY"),
    AI_MODEL: v("AI_MODEL"),
    AI_DAILY_LIMIT: v("AI_DAILY_LIMIT"),
    AI_PAID_ENABLED: v("AI_PAID_ENABLED"),
    DEV_MAIL_URL: v("DEV_MAIL_URL"),
    EMAIL_PROVIDER: v("EMAIL_PROVIDER"),
    EMAIL_FROM: v("EMAIL_FROM"),
    SMTP_URL: v("SMTP_URL"),
    RESEND_API_KEY: v("RESEND_API_KEY"),
    CRON_SECRET: v("CRON_SECRET"),
    SHOW_TEST_DATA: v("SHOW_TEST_DATA"),
  });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    // Logged server-side only (visible in the hosting provider's runtime logs); never sent to browsers.
    console.error(`[env] Invalid environment configuration: ${issues}`);
    throw new Error(`Invalid environment configuration: ${issues}. See .env.example`);
  }
  if (parsed.data.APP_ENV === "production" && parsed.data.PAYMENTS_PROVIDER === "sandbox") {
    console.warn("[env] production is running with the sandbox payment provider");
  }
  cached = parsed.data;
  return cached;
}
export const isDev = () => env().APP_ENV !== "production";
