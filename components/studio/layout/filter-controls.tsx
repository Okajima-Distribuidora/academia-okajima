"use client";
import { IconChevronDown } from "@tabler/icons-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
export function FilterPopover({
  label,
  summary,
  children,
}: {
  label: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <Field className="min-w-0">
      <FieldLabel>{label}</FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="w-full min-w-0 justify-between"
            />
          }
          aria-label={`${label}: ${summary}`}
          title={summary}
        >
          <span className="truncate">{summary}</span>
          <IconChevronDown data-icon="inline-end" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-80 max-w-[calc(100vw-2rem)] p-4"
        >
          <PopoverTitle>{label}</PopoverTitle>
          {children}
        </PopoverContent>
      </Popover>
    </Field>
  );
}

export function FilterCheck({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <FieldLabel htmlFor={id} className="min-w-0 break-words">
        {label}
      </FieldLabel>
    </Field>
  );
}
