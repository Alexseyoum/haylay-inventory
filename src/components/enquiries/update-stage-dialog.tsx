"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/app/status-badge";
import type { FieldErrors } from "@/domain/schemas";
import { ENQUIRY_TRANSITIONS } from "@/domain/transitions";
import { changeEnquiryStage } from "@/server/enquiries/actions";
import { firstError } from "@/components/clients/form-helpers";
import { stageLabel, type EnquiryStage } from "./labels";

const STAGE_HINTS: Record<EnquiryStage, string> = {
  NEW: "Back in the pipeline as a fresh lead.",
  CONTACTED: "First conversation has happened.",
  QUALIFIED: "There is a real need, budget and timeline.",
  QUOTED: "A quotation has been sent to the client.",
  WON: "The client said yes. Their record becomes Active.",
  LOST: "Closed without a sale. A reason is required.",
};

/** Offers only the stages allowed by ENQUIRY_TRANSITIONS from the current stage. */
export function UpdateStageDialog({ enquiryId, currentStage }: { enquiryId: string; currentStage: EnquiryStage }) {
  const nextStages = ENQUIRY_TRANSITIONS[currentStage];
  const [open, setOpen] = useState(false);
  const router = useRouter();

  if (nextStages.length === 0) {
    return (
      <span className="inline-flex h-8 items-center rounded-lg border border-dashed px-2.5 text-sm text-muted-foreground" title="No further stages">
        Closed as {stageLabel(currentStage).toLowerCase()}
      </span>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        Update stage
        <ArrowRight data-icon="inline-end" aria-hidden />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update stage</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-1.5">
            Currently <StatusBadge status={currentStage} />
          </DialogDescription>
        </DialogHeader>
        <StageForm
          enquiryId={enquiryId}
          nextStages={nextStages}
          onCancel={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function StageForm({ enquiryId, nextStages, onDone, onCancel }: { enquiryId: string; nextStages: readonly EnquiryStage[]; onDone: () => void; onCancel: () => void }) {
  const [stage, setStage] = useState<EnquiryStage | null>(nextStages.length === 1 ? nextStages[0] : null);
  const [lostReason, setLostReason] = useState("");
  const [errors, setErrors] = useState<FieldErrors | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const items = nextStages.map((s) => ({ value: s, label: stageLabel(s) }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stage) {
      setErrors({ stage: ["Choose the next stage."] });
      return;
    }
    const payload = { id: enquiryId, stage, lostReason: stage === "LOST" ? lostReason : "" };
    startTransition(async () => {
      const result = await changeEnquiryStage(payload);
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.fieldErrors ? result.fieldErrors._form?.[0] : result.error);
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      toast.success(`Enquiry moved to ${stageLabel(result.data.stage)}`);
      onDone();
    });
  }

  const err = (field: string) => firstError(errors, field);

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <FieldGroup>
        <Field data-invalid={err("stage") ? true : undefined}>
          <FieldLabel htmlFor="enquiry-stage">Move to</FieldLabel>
          <Select
            value={stage}
            onValueChange={(value) => {
              setStage(value);
              setErrors(undefined);
            }}
            items={items}
          >
            <SelectTrigger id="enquiry-stage" className="w-full" aria-invalid={Boolean(err("stage"))}>
              <SelectValue placeholder="Choose the next stage" />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {stage ? <FieldDescription>{STAGE_HINTS[stage]}</FieldDescription> : null}
          <FieldError>{err("stage")}</FieldError>
        </Field>

        {stage === "LOST" ? (
          <Field data-invalid={err("lostReason") ? true : undefined}>
            <FieldLabel htmlFor="enquiry-lost-reason">Reason lost</FieldLabel>
            <Textarea
              id="enquiry-lost-reason"
              name="lostReason"
              rows={3}
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              placeholder="e.g. Chose a competitor on price; budget postponed to next quarter"
              aria-invalid={Boolean(err("lostReason"))}
              autoFocus
            />
            <FieldError>{err("lostReason")}</FieldError>
          </Field>
        ) : null}
      </FieldGroup>

      {formError ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !stage} variant={stage === "LOST" ? "destructive" : "default"}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {pending ? "Updating…" : stage ? `Move to ${stageLabel(stage)}` : "Move"}
        </Button>
      </div>
    </form>
  );
}
