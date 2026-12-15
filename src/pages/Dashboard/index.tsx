import { Button } from "@evoapi/design-system/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@evoapi/design-system/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@evoapi/design-system/skeleton";
import { AlertTriangle, Check, ChevronsUpDown, Circle, Layers, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import { BaseHeader } from "@/components/base-header";
import { InstanceCard } from "@/components/instance-card";

import { useFetchInstances } from "@/lib/queries/instance/fetchInstances";
import { useManageInstance } from "@/lib/queries/instance/manageInstance";

import { Instance } from "@/types/evolution.types";

import { NewInstance } from "./NewInstance";

function Dashboard() {
  const { t } = useTranslation();

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Instance | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingName, setDeletingName] = useState<string | null>(null);
  // Deletion progress: 0 not started, 1 logging out, 2 deleting, 3 waiting for the server,
  // 4 done, -1 not confirmed (the server still returns the instance, or no poll got an answer).
  const [deleteStep, setDeleteStep] = useState(0);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const [deleteUnchecked, setDeleteUnchecked] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [nameSearch, setNameSearch] = useState("");
  const [searchStatus, setSearchStatus] = useState("all");

  const { deleteInstance, logout } = useManageInstance();
  const { data: instances, isLoading, refetch } = useFetchInstances();

  const resetTable = async () => {
    await refetch();
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
    setDeleteConfirmText("");
    setDeleteStep(0);
  };

  /**
   * The API answers "Instance deleted" and removes the instance afterwards, on an event
   * (`remove.instance`), so the list refetched one second later could still contain it and the
   * card stayed on screen until the page was reloaded. Now the card is hidden at once (by ID: a
   * new instance with the same name has another ID) and the list is polled until the server stops
   * returning it. The dialog shows each step and only says "Deleted" once that has happened.
   */
  const handleDelete = async () => {
    if (!deleteTarget) return;
    const name = deleteTarget.name;
    const id = deleteTarget.id;
    setDeletingName(name);
    setLogoutFailed(false);
    setDeleteUnchecked(false);
    // Hidden as soon as the deletion starts, and shown again in `finally` unless the server stopped returning it.
    setHiddenIds((ids) => [...ids, id]);
    try {
      setDeleteStep(1);
      try {
        await logout(name);
      } catch (error) {
        // The deletion goes on (the API logs out again and removes the session), but the step is not shown as done.
        console.error("Error logout:", error);
        setLogoutFailed(true);
      }

      setDeleteStep(2);
      await deleteInstance(name);

      // Poll for 15 seconds at most, whatever each request takes. A failed poll says nothing about
      // the instance, so only lists from successful polls count.
      setDeleteStep(3);
      const deadline = Date.now() + 15_000;
      let gone = false;
      let checked = false;
      while (!gone && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        const result = await refetch();
        if (result.isError || !Array.isArray(result.data)) continue;
        checked = true;
        gone = !result.data.some((inst) => inst.id === id);
      }

      // Not confirmed: either the server still returns it (it may not have been deleted) or no poll got an answer.
      setDeleteUnchecked(!gone && !checked);
      setDeleteStep(gone ? 4 : -1);
    } catch (error: unknown) {
      console.error("Error instance delete:", error);
      const message = error instanceof Error ? error.message : "Erro ao remover instância";
      toast.error(message);
      setDeleteStep(0);
    } finally {
      setHiddenIds((ids) => ids.filter((x) => x !== id));
      setDeletingName(null);
    }
  };

  const filteredInstances = useMemo(() => {
    let list = (instances ?? []).filter((i) => !hiddenIds.includes(i.id));
    if (searchStatus !== "all") {
      list = list.filter((i) => i.connectionStatus === searchStatus);
    }
    const q = nameSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((i) => i.name.toLowerCase().includes(q) || (i.profileName && i.profileName.toLowerCase().includes(q)));
  }, [instances, nameSearch, searchStatus, hiddenIds]);

  const instanceStatuses = [
    { value: "all", label: t("status.all") },
    { value: "close", label: t("status.closed") },
    { value: "connecting", label: t("status.connecting") },
    { value: "open", label: t("status.open") },
  ];

  const totalCount = filteredInstances.length;
  const confirmValid = deleteConfirmText === deleteTarget?.name;

  return (
    <div className="flex h-full flex-col">
      <BaseHeader
        title={t("dashboard.title")}
        subtitle={t("dashboard.subtitle", { defaultValue: "Gerencie suas instâncias WhatsApp" })}
        searchValue={nameSearch}
        onSearchChange={setNameSearch}
        searchPlaceholder={t("dashboard.search")}
        primaryAction={{
          label: t("instance.button.create"),
          icon: <Plus className="h-4 w-4" />,
          onClick: () => setCreateOpen(true),
        }}
        secondaryActions={[
          {
            label: t("button.refresh", { defaultValue: "Atualizar" }),
            icon: <RefreshCw className="h-4 w-4" />,
            onClick: resetTable,
          },
        ]}
      >
        <div className="flex items-center justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                {t("dashboard.status")}
                <ChevronsUpDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {instanceStatuses.map((s) => (
                <DropdownMenuCheckboxItem
                  key={s.value}
                  checked={searchStatus === s.value}
                  onCheckedChange={(checked) => {
                    if (checked) setSearchStatus(s.value);
                  }}
                >
                  {s.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </BaseHeader>

      <div className="flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-56 rounded-lg" />
            ))}
          </div>
        ) : totalCount === 0 ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-sidebar-border p-8 text-center">
            <Layers className="h-10 w-10 text-muted-foreground" />
            <div>
              <h3 className="text-lg font-semibold">{t("dashboard.empty.title", { defaultValue: "Nenhuma instância encontrada" })}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("dashboard.empty.description", { defaultValue: "Crie sua primeira instância para começar" })}
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)} className="mt-2">
              <Plus className="mr-2 h-4 w-4" />
              {t("instance.button.create")}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredInstances.map((instance) => (
              <InstanceCard
                key={instance.id}
                instance={instance}
                isDeleting={deletingName === instance.name}
                onDelete={(inst) => setDeleteTarget(inst)}
              />
            ))}
          </div>
        )}
      </div>

      <NewInstance resetTable={resetTable} open={createOpen} onOpenChange={setCreateOpen} />

      {/* While the deletion runs (steps 1 to 3) the dialog cannot be closed. */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && !(deleteStep >= 1 && deleteStep <= 3) && closeDeleteModal()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-500">
              <Trash2 className="h-5 w-5" />
              {t("modal.delete.title")}
            </DialogTitle>
            <DialogDescription>
              {deleteStep === 0 ? t("modal.delete.message", { instanceName: deleteTarget?.name ?? "" }) : t("modal.delete.progress.subtitle", { instanceName: deleteTarget?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>

          {deleteStep === 0 ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("modal.delete.confirm", { defaultValue: "Digite o nome da instância para confirmar:" })}</label>
                <Input placeholder={deleteTarget?.name} value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} />
              </div>

              <DialogFooter className="flex gap-2">
                <Button variant="outline" onClick={closeDeleteModal}>
                  {t("button.cancel")}
                </Button>
                <Button variant="destructive" onClick={handleDelete} disabled={!confirmValid || deletingName === deleteTarget?.name}>
                  {deletingName === deleteTarget?.name ? t("button.deleting") : t("button.delete")}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <DeleteProgress step={deleteStep} logoutFailed={logoutFailed} unchecked={deleteUnchecked} onClose={closeDeleteModal} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Progress of an instance deletion: bar, percentage and steps, then what was removed (or that it was not). */
function DeleteProgress({ step, logoutFailed = false, unchecked = false, onClose }: { step: number; logoutFailed?: boolean; unchecked?: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const failed = step === -1;
  const percent = failed ? 75 : step * 25;
  const reached = failed ? 3 : step;
  const steps = [t("modal.delete.progress.step1"), t("modal.delete.progress.step2"), t("modal.delete.progress.step3")];

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex items-center justify-between text-sm font-medium">
        <span>{step === 4 ? t("modal.delete.progress.done") : failed ? t("modal.delete.progress.failed") : t("modal.delete.progress.working")}</span>
        <span className="tabular-nums">{percent}%</span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className={`h-full rounded-full transition-all duration-500 ${failed ? "bg-red-500" : "bg-primary"}`} style={{ width: `${percent}%` }} />
      </div>

      <ul className="space-y-2 text-sm">
        {steps.map((label, index) => {
          const n = index + 1;
          // A failed logout is not shown as done: the deletion goes on, but that step did not happen.
          const skipped = n === 1 && logoutFailed && reached > 1;
          const done = !skipped && (reached > n || step === 4);
          const stepFailed = failed && n === 3;
          const current = !done && !skipped && !stepFailed && reached === n;
          return (
            <li key={label} className={`flex items-center gap-2 ${done || current || stepFailed || skipped ? "" : "text-muted-foreground"}`}>
              {skipped ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
              ) : done ? (
                <Check className="h-4 w-4 shrink-0 text-green-500" />
              ) : stepFailed ? (
                <X className="h-4 w-4 shrink-0 text-red-500" />
              ) : current ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <Circle className="h-4 w-4 shrink-0" />
              )}
              <span>{skipped ? t("modal.delete.progress.step1Failed") : label}</span>
            </li>
          );
        })}
      </ul>

      {step === 4 && (
        <>
          <p className="text-sm text-green-500">{t("modal.delete.progress.doneMessage")}</p>
          <p className="text-sm text-muted-foreground">{t("modal.delete.progress.doneDetail")}</p>
        </>
      )}
      {failed && <p className="text-sm text-red-500">{unchecked ? t("modal.delete.progress.uncheckedMessage") : t("modal.delete.progress.failedMessage")}</p>}

      {/* No automatic close: the result stays on screen until it is dismissed. */}
      {(step === 4 || failed) && (
        <DialogFooter>
          <Button onClick={onClose}>{t("modal.delete.progress.close")}</Button>
        </DialogFooter>
      )}
    </div>
  );
}

export default Dashboard;
