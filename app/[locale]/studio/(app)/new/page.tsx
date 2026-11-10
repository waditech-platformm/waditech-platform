import { isLocale, type Locale } from "@/lib/i18n/config";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Textarea, Label } from "@/components/ui/form";
import { Alert } from "@/components/ui/primitives";
import { createCampaignAction } from "@/features/studio/actions";
import { getStudioUser } from "@/features/studio/auth";
import { can } from "@/features/studio/permissions";
import { sd } from "@/features/studio/i18n";
import { Panel } from "@/features/studio/ui";
import { env } from "@/lib/env";

export default async function NewRequest({ params }: PageProps<"/[locale]/studio/new">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const t = sd(locale);
  const user = await getStudioUser();
  const paid = env().AI_PAID_ENABLED === "true" && !!env().AI_API_KEY;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{t.newReq.title}</h1>
        <p className="mt-1 text-muted">{t.newReq.lead}</p>
      </div>
      <Panel title={t.newReq.label}>
        {!can(user?.role, "create_campaign") ? <Alert tone="warning">{t.errors.forbidden}</Alert> : (
          <ActionForm action={createCampaignAction}>
            <Label htmlFor="request">{t.newReq.label}</Label>
            <Textarea id="request" name="request" dir="auto" required rows={6} defaultValue={t.newReq.example} className="text-base leading-relaxed" />
            <p className="mt-2 text-xs text-muted">{t.newReq.provider}: {paid ? `${env().AI_PROVIDER} (${env().AI_MODEL ?? "default"})` : t.newReq.providerTemplate}</p>
            <div className="mt-5"><SubmitButton pendingLabel={t.newReq.pending}>{t.newReq.submit}</SubmitButton></div>
          </ActionForm>
        )}
      </Panel>
    </div>
  );
}
