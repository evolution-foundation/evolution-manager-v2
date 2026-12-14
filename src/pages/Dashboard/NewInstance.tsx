import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

import { Button } from "@evoapi/design-system/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormInput, FormSelect } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

import { getProvider } from "@/lib/queries/token";
import { cn } from "@/lib/utils";
import { useManageInstance } from "@/lib/queries/instance/manageInstance";

import { NewInstance as NewInstanceType } from "@/types/evolution.types";

import { EvoHubConnect } from "./EvoHubConnect";
import { GoNewInstance } from "./GoNewInstance";

const stringOrUndefined = z
  .string()
  .optional()
  .transform((value) => (value === "" ? undefined : value));

const FormSchema = z.object({
  name: z.string(),
  token: stringOrUndefined,
  number: stringOrUndefined,
  businessId: stringOrUndefined,
  integration: z.enum(["WHATSAPP-BUSINESS", "WHATSAPP-BAILEYS", "EVOLUTION", "EVOHUB"]),
});

// Meta's permanent access token is masked like a password, with a button to check what was pasted.
// `FormInput` and `FormControl` pass the field props and the label's id to it: they go to the input.
const SecretInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input ref={ref} {...props} type={visible ? "text" : "password"} autoComplete="off" spellCheck={false} className={cn("pr-10", className)} />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? t("instance.form.cloudApi.token.hide") : t("instance.form.cloudApi.token.show")}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground">
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});
SecretInput.displayName = "SecretInput";

function NewInstance({ resetTable, open, onOpenChange }: { resetTable: () => void; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { createInstance } = useManageInstance();
  const setOpen = onOpenChange;
  const options = [
    {
      value: "WHATSAPP-BAILEYS",
      label: t("instance.form.integration.baileys"),
    },
    {
      value: "WHATSAPP-BUSINESS",
      label: t("instance.form.integration.whatsapp"),
    },
    {
      value: "EVOLUTION",
      label: t("instance.form.integration.evolution"),
    },
    {
      value: "EVOHUB",
      label: t("instance.form.integration.evohub"),
    },
  ];

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      name: "",
      integration: "WHATSAPP-BAILEYS",
      token: uuidv4().replace("-", "").toUpperCase(),
      number: "",
      businessId: "",
    },
  });

  const integrationSelected = form.watch("integration");
  const isCloudApi = integrationSelected === "WHATSAPP-BUSINESS";

  // The token field starts with a generated instance token. A Cloud API instance needs Meta's
  // access token there instead, so the generated value is cleared when switching to it and put
  // back when switching away. A token typed by the user is left alone.
  const generatedToken = useRef(form.getValues("token"));
  useEffect(() => {
    const current = form.getValues("token") ?? "";
    if (isCloudApi) {
      if (current === generatedToken.current) form.setValue("token", "");
    } else if (!current) {
      form.setValue("token", generatedToken.current);
    }
  }, [isCloudApi, form]);

  const onSubmit = async (data: z.infer<typeof FormSchema>) => {
    try {
      const instanceData: NewInstanceType = {
        instanceName: data.name,
        integration: data.integration,
        token: data.token === "" ? null : data.token,
        number: data.number === "" ? null : data.number,
        businessId: data.businessId === "" ? null : data.businessId,
      };

      await createInstance(instanceData);

      toast.success(t("toast.instance.created"));
      setOpen(false);
      onReset();
      resetTable();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Error:", error);
      toast.error(`Error : ${error?.response?.data?.response?.message}`);
    }
  };

  const onReset = () => {
    generatedToken.current = uuidv4().replace("-", "").toLocaleUpperCase();
    form.reset({
      name: "",
      integration: "WHATSAPP-BAILEYS",
      token: generatedToken.current,
      number: "",
      businessId: "",
    });
  };

  // Conclusão do fluxo EvoHub (link-existing): a Instance foi criada server-side.
  // Reaproveita o fechamento padrão (fechar diálogo, resetar form e tabela).
  const onAfterEvoHubConnected = () => {
    toast.success(t("toast.instance.created"));
    setOpen(false);
    onReset();
    resetTable();
  };

  if (getProvider() === "go") {
    return <GoNewInstance resetTable={resetTable} open={open} onOpenChange={onOpenChange} />;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[650px]" onCloseAutoFocus={onReset}>
        <DialogHeader>
          <DialogTitle>{t("instance.modal.title")}</DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
            <FormInput required name="name" label={t("instance.form.name")}>
              <Input />
            </FormInput>
            <FormSelect name="integration" label={t("instance.form.integration.label")} options={options} />
            <FormInput required name="token" label={isCloudApi ? t("instance.form.cloudApi.token.label") : t("instance.form.token")}>
              {isCloudApi ? <SecretInput placeholder={t("instance.form.cloudApi.token.placeholder")} /> : <Input />}
            </FormInput>
            {isCloudApi && <p className="-mt-2 text-xs text-muted-foreground">{t("instance.form.cloudApi.token.hint")}</p>}
            {/* For the Cloud API, `number` is Meta's phone number ID: the API requires it, builds every
                Graph call with it and matches incoming webhooks to the instance by it. */}
            <FormInput required={isCloudApi} name="number" label={isCloudApi ? t("instance.form.cloudApi.number.label") : t("instance.form.number")}>
              <Input type={isCloudApi ? "text" : "tel"} placeholder={isCloudApi ? t("instance.form.cloudApi.number.placeholder") : undefined} />
            </FormInput>
            {isCloudApi && (
              <>
                <p className="-mt-2 text-xs text-muted-foreground">{t("instance.form.cloudApi.number.hint")}</p>
                <FormInput required name="businessId" label={t("instance.form.cloudApi.businessId.label")}>
                  <Input placeholder={t("instance.form.cloudApi.businessId.placeholder")} />
                </FormInput>
                <p className="-mt-2 text-xs text-muted-foreground">{t("instance.form.cloudApi.businessId.hint")}</p>
              </>
            )}
            {integrationSelected === "EVOHUB" && (
              <EvoHubConnect instanceName={form.watch("name")} onConnected={onAfterEvoHubConnected} />
            )}
            {integrationSelected !== "EVOHUB" && (
              <DialogFooter>
                <Button type="submit">{t("instance.button.save")}</Button>
              </DialogFooter>
            )}
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}

export { NewInstance };
