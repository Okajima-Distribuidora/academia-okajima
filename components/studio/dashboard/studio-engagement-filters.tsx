"use client";

import { IconCalendar } from "@tabler/icons-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type EngagementFormat,
  type EngagementTimeFilter,
  engagementPeriods,
  engagementToday,
  engagementWindow,
} from "@/lib/studio/stats/engagement-contracts";

const formats = [
  { value: "all", label: "Vídeos e Shorts" },
  { value: "videos", label: "Vídeos" },
  { value: "shorts", label: "Shorts" },
];
const shortDate = (value: string) => value.split("-").reverse().join("/");

export function StudioEngagementFilters({
  format,
  time,
  onFormatChange,
  onTimeChange,
}: {
  format: EngagementFormat;
  time: EngagementTimeFilter;
  onFormatChange: (value: EngagementFormat) => void;
  onTimeChange: (value: EngagementTimeFilter) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [today, setToday] = useState("");
  const [error, setError] = useState("");

  function openCustom() {
    const today = engagementToday();
    setToday(today);
    setStart(
      time.period === "custom"
        ? time.start
        : engagementToday(Date.now() - 27 * 86_400_000),
    );
    setEnd(time.period === "custom" ? time.end : today);
    setError("");
    setOpen(true);
  }

  return (
    <>
      <FieldGroup className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)] sm:items-end">
        <Field className="min-w-0">
          <FieldLabel htmlFor={`${id}-format`}>Formato</FieldLabel>
          <Select
            items={formats}
            value={format}
            onValueChange={(value) => {
              if (value) onFormatChange(value as EngagementFormat);
            }}
          >
            <SelectTrigger id={`${id}-format`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {formats.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field className="min-w-0">
          <FieldLabel htmlFor={`${id}-period`}>Período</FieldLabel>
          <Select
            items={engagementPeriods}
            value={time.period}
            onValueChange={(value) => {
              if (value === "custom") openCustom();
              else if (value) onTimeChange({ period: value });
            }}
          >
            <SelectTrigger id={`${id}-period`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {engagementPeriods.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        {time.period === "custom" && (
          <Button
            variant="outline"
            onClick={openCustom}
            aria-label="Editar intervalo personalizado"
            className="w-full sm:col-span-2 sm:w-fit"
          >
            <IconCalendar data-icon="inline-start" />
            {shortDate(time.start)} – {shortDate(time.end)}
          </Button>
        )}
      </FieldGroup>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Período personalizado</DialogTitle>
            <DialogDescription>
              Escolha as datas inicial e final. O intervalo inclui os dois dias,
              no horário de Brasília.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const next = { period: "custom", start, end } as const;
              try {
                engagementWindow(next);
              } catch (error) {
                setError(
                  error instanceof Error ? error.message : "Confira as datas.",
                );
                return;
              }
              onTimeChange(next);
              setOpen(false);
            }}
          >
            <FieldGroup>
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor={`${id}-start`}>Data inicial</FieldLabel>
                <Input
                  id={`${id}-start`}
                  type="date"
                  required
                  min="2020-01-01"
                  max={end || today}
                  value={start}
                  onChange={(event) => {
                    setStart(event.target.value);
                    setError("");
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
              </Field>
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor={`${id}-end`}>Data final</FieldLabel>
                <Input
                  id={`${id}-end`}
                  type="date"
                  required
                  min={start || "2020-01-01"}
                  max={today}
                  value={end}
                  onChange={(event) => {
                    setEnd(event.target.value);
                    setError("");
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
              </Field>
              {error && (
                <FieldError id={`${id}-error`} role="alert">
                  {error}
                </FieldError>
              )}
            </FieldGroup>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">Aplicar período</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
