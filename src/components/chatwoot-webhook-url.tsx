import { AxiosError } from "axios";
import { Copy } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@evoapi/design-system/button";

import { useFetchChatwoot } from "@/lib/queries/chatwoot/fetchChatwoot";
import { getToken, TOKEN_ID } from "@/lib/queries/token";
import { cn } from "@/lib/utils";

import { copyToClipboard } from "@/utils/copy-to-clipboard";

/**
 * The URL Chatwoot has to call for this instance: the webhook of its API channel inbox. Evolution
 * API builds it as `<SERVER_URL>/chatwoot/webhook/<instance name>`, sets it on the inbox it creates
 * itself, and returns it as `webhook_url` from `/chatwoot/find` once the integration is saved;
 * whoever creates the inbox by hand has to paste it there.
 *
 * The API's value is shown when there is one, since `SERVER_URL` can differ from the address the
 * Manager uses. Before the integration is saved (or with `SERVER_URL` unset) the address is built
 * from the Manager's API URL. Nothing is shown when the API answers with a client error, such as
 * "Chatwoot is disabled" on the server.
 */
export function ChatwootWebhookUrl({ instanceName, token, className }: { instanceName: string; token?: string; className?: string }) {
  const { t } = useTranslation();
  const { data, error, isPending } = useFetchChatwoot({ instanceName, token });

  const status = error instanceof AxiosError ? error.response?.status : undefined;
  if (isPending || (status !== undefined && status >= 400 && status < 500)) return null;

  const fromApi = typeof data?.webhook_url === "string" && /^https?:\/\//i.test(data.webhook_url) ? data.webhook_url : undefined;
  const url = fromApi ?? `${getToken(TOKEN_ID.API_URL) ?? ""}/chatwoot/webhook/${encodeURIComponent(instanceName)}`;

  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs font-medium text-muted-foreground">{t("chatwoot.webhookUrl.label")}</p>
      <div className="flex items-center gap-2 rounded-sm bg-primary/20 px-2 py-1">
        {/* The whole URL, wrapped: a cut one could be copied by hand incompletely. */}
        <code className="block min-w-0 flex-1 break-all text-xs">{url}</code>
        <Button type="button" variant="ghost" size="icon" title={t("chatwoot.webhookUrl.copy")} aria-label={t("chatwoot.webhookUrl.copy")} onClick={() => copyToClipboard(url)}>
          <Copy size="15" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("chatwoot.webhookUrl.hint")}</p>
    </div>
  );
}
