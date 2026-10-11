"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/components/app/use-server-action";
import { labelOf, type ColumnDef } from "@/domain/item-columns";
import { createItemAction, removeItemImageAction, updateItemAction, uploadItemImageAction } from "@/server/items/actions";
import type { ItemRow } from "@/server/items/queries";
import { ItemImage } from "./item-image";

type Props = { mode: "create"; columns: ColumnDef[] } | { mode: "edit"; columns: ColumnDef[]; item: ItemRow };

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function ItemDialog(props: Props) {
  const router = useRouter();
  const { columns } = props;
  const editing = props.mode === "edit" ? props.item : null;
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const action = useServerAction(editing ? updateItemAction : createItemAction);
  const { pending, fieldErrors, error } = action;
  const busy = pending || uploading;
  const custom = columns.filter((c) => !c.builtIn);
  const prefix = editing ? `item-${editing.id}` : "item-new";
  const label = (key: string, fallback: string) => labelOf(columns, key, fallback);

  async function uploadPicture(itemId: string): Promise<boolean> {
    const file = fileRef.current?.files?.[0];
    if (!file) return true;
    const fd = new FormData();
    fd.set("id", itemId);
    fd.set("file", file);
    setUploading(true);
    try {
      const result = await uploadItemImageAction(fd);
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      return true;
    } finally {
      setUploading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const attributes = Object.fromEntries(custom.map((c) => [c.key, fd.get(`attr.${c.key}`)]));
    const input = {
      ...(editing ? { id: editing.id } : {}),
      partNumber: fd.get("partNumber"),
      partName: fd.get("partName"),
      itemCode: fd.get("itemCode"),
      description: fd.get("description"),
      purchasePrice: fd.get("purchasePrice") ?? "",
      sellingPrice: fd.get("sellingPrice") ?? "",
      attributes,
    };
    action.run(input, {
      success: (data) => (editing ? `${data.partName} updated.` : `${data.partName} added.`),
      onSuccess: async (data) => {
        await uploadPicture(data.id);
        setOpen(false);
        router.refresh();
      },
    });
  }

  async function uploadNow() {
    if (!editing) return;
    if (!fileRef.current?.files?.length) {
      toast.error("Choose a picture first.");
      return;
    }
    if (await uploadPicture(editing.id)) {
      toast.success("Picture saved.");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    }
  }

  async function removePicture() {
    if (!editing) return;
    setUploading(true);
    try {
      const result = await removeItemImageAction({ id: editing.id });
      if (!result.ok) toast.error(result.error);
      else {
        toast.success("Picture removed.");
        router.refresh();
      }
    } finally {
      setUploading(false);
    }
  }

  function fieldProps(name: string) {
    const invalid = Boolean(fieldErrors[name]) || undefined;
    return { "data-invalid": invalid, invalid };
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) action.reset();
      }}
    >
      {editing ? (
        <DialogTrigger render={<Button size="sm" variant="outline" />}>
          <Pencil data-icon="inline-start" aria-hidden />
          Edit
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus data-icon="inline-start" aria-hidden />
          Add item
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.partName}` : "Add item"}</DialogTitle>
          <DialogDescription>{editing ? "Change any field. Stock quantities are changed from the Stock screen." : "Fill in the item details. Stock is received afterwards from the Stock screen."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={fieldProps("partNumber")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-partNumber`}>{label("partNumber", "Part number")}</FieldLabel>
              <Input id={`${prefix}-partNumber`} name="partNumber" defaultValue={editing?.partNumber ?? ""} required maxLength={80} aria-invalid={fieldProps("partNumber").invalid} disabled={busy} />
              <FieldError>{fieldErrors.partNumber?.[0]}</FieldError>
            </Field>
            <Field data-invalid={fieldProps("itemCode")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-itemCode`}>{label("itemCode", "Item code")}</FieldLabel>
              <Input id={`${prefix}-itemCode`} name="itemCode" defaultValue={editing?.itemCode ?? ""} required maxLength={64} aria-invalid={fieldProps("itemCode").invalid} disabled={busy} />
              <FieldError>{fieldErrors.itemCode?.[0]}</FieldError>
            </Field>
            <Field className="sm:col-span-2" data-invalid={fieldProps("partName")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-partName`}>{label("partName", "Part name")}</FieldLabel>
              <Input id={`${prefix}-partName`} name="partName" defaultValue={editing?.partName ?? ""} required maxLength={160} aria-invalid={fieldProps("partName").invalid} disabled={busy} />
              <FieldError>{fieldErrors.partName?.[0]}</FieldError>
            </Field>
            <Field data-invalid={fieldProps("purchasePrice")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-purchasePrice`}>{label("purchasePrice", "Purchase price")} (ETB)</FieldLabel>
              <Input id={`${prefix}-purchasePrice`} name="purchasePrice" inputMode="decimal" defaultValue={editing?.purchasePrice ?? ""} placeholder="0.00" aria-invalid={fieldProps("purchasePrice").invalid} disabled={busy} />
              <FieldError>{fieldErrors.purchasePrice?.[0]}</FieldError>
            </Field>
            <Field data-invalid={fieldProps("sellingPrice")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-sellingPrice`}>{label("sellingPrice", "Selling price")} (ETB)</FieldLabel>
              <Input id={`${prefix}-sellingPrice`} name="sellingPrice" inputMode="decimal" defaultValue={editing?.sellingPrice ?? ""} placeholder="0.00" aria-invalid={fieldProps("sellingPrice").invalid} disabled={busy} />
              <FieldError>{fieldErrors.sellingPrice?.[0]}</FieldError>
            </Field>
            {custom.map((c) => {
              const id = `${prefix}-attr-${c.key}`;
              const current = editing?.attributes[c.key];
              const value = current === null || current === undefined ? "" : String(current);
              const invalid = Boolean(fieldErrors[c.key]) || undefined;
              return (
                <Field key={c.key} data-invalid={invalid}>
                  <FieldLabel htmlFor={id}>
                    {c.label}
                    {!c.visible ? <span className="ml-1 text-xs font-normal text-muted-foreground">(hidden column)</span> : null}
                  </FieldLabel>
                  {c.type === "NUMBER" ? (
                    <Input id={id} name={`attr.${c.key}`} type="number" step="any" defaultValue={value} required={c.required} aria-invalid={invalid} disabled={busy} />
                  ) : c.type === "DATE" ? (
                    <Input id={id} name={`attr.${c.key}`} type="date" defaultValue={value} required={c.required} aria-invalid={invalid} disabled={busy} />
                  ) : c.type === "MONEY" ? (
                    <Input id={id} name={`attr.${c.key}`} inputMode="decimal" placeholder="0.00" defaultValue={value} required={c.required} aria-invalid={invalid} disabled={busy} />
                  ) : (
                    <Input id={id} name={`attr.${c.key}`} defaultValue={value} maxLength={500} required={c.required} aria-invalid={invalid} disabled={busy} />
                  )}
                  <FieldError>{fieldErrors[c.key]?.[0]}</FieldError>
                </Field>
              );
            })}
            <Field className="sm:col-span-2" data-invalid={fieldProps("description")["data-invalid"]}>
              <FieldLabel htmlFor={`${prefix}-description`}>Description</FieldLabel>
              <Textarea id={`${prefix}-description`} name="description" defaultValue={editing?.description ?? ""} rows={2} maxLength={2000} placeholder="Optional notes, in any language" disabled={busy} />
              <FieldError>{fieldErrors.description?.[0]}</FieldError>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor={`${prefix}-file`}>{label("image", "Picture")}</FieldLabel>
              <div className="flex flex-wrap items-center gap-3">
                {editing ? <ItemImage src={editing.thumbUrl} alt={editing.partName} size={56} /> : null}
                <Input id={`${prefix}-file`} ref={fileRef} name="file" type="file" accept={ACCEPT} className="max-w-xs" disabled={busy} />
                {editing ? (
                  <>
                    <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={uploadNow}>
                      {uploading ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : <ImageUp data-icon="inline-start" aria-hidden />}
                      Upload
                    </Button>
                    {editing.imageUrl ? (
                      <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={removePicture}>
                        <X data-icon="inline-start" aria-hidden />
                        Remove
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
              <FieldDescription>JPEG, PNG, WebP or GIF up to 5 MB. {editing ? "Upload replaces the current picture." : "It is uploaded right after the item is saved."}</FieldDescription>
            </Field>
          </FieldGroup>
          {error && !Object.keys(fieldErrors).length ? (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" disabled={busy} />}>Cancel</DialogClose>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden /> : null}
              {busy ? "Saving…" : editing ? "Save changes" : "Add item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
