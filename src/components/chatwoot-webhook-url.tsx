import { Copy } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@evoapi/design-system/button";

import { getToken, TOKEN_ID } from "@/lib/queries/token";
import { cn } from "@/lib/utils";

import { copyToClipboard } from "@/utils/copy-to-clipboard";

/**
 * The URL Chatwoot has to call for this instance: the webhook of its API channel inbox. Evolution
 * API builds it as `<server URL>/chatwoot/webhook/<instance name>` and sets it on the inbox it
 * creates itself; whoever creates the inbox by hand has to paste it there.
 */
export function ChatwootWebhookUrl({ instanceName, className }: { instanceName: string; className?: string }) {
  const { t } = useTranslation();
  const url = `${getToken(TOKEN_ID.API_URL) ?? ""}/chatwoot/webhook/${encodeURIComponent(instanceName)}`;

  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs font-medium text-muted-foreground">{t("chatwoot.webhookUrl.label")}</p>
      <div className="flex items-center gap-2 rounded-sm bg-primary/20 px-2 py-1">
        <code className="block min-w-0 flex-1 truncate text-xs" title={url}>
          {url}
        </code>
        <Button type="button" variant="ghost" size="icon" title={t("chatwoot.webhookUrl.copy")} aria-label={t("chatwoot.webhookUrl.copy")} onClick={() => copyToClipboard(url)}>
          <Copy size="15" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("chatwoot.webhookUrl.hint")}</p>
    </div>
  );
}
