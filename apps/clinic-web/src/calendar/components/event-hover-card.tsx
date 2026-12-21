"use client";

import { parseISO } from "date-fns";
import { useState } from "react";

import type { IEvent } from "@/calendar/interfaces";
import { useFmt } from "@/calendar/locale";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Hovering an appointment shows the patient's full name (cut on narrow cards), the day and the time. */
export function EventHoverCard({ event, disabled, children }: { event: IEvent; disabled?: boolean; children: React.ReactElement }) {
  const fmt = useFmt();
  const [open, setOpen] = useState(false);
  const start = parseISO(event.startDate);

  return (
    <Tooltip open={open && !disabled} onOpenChange={setOpen} delayDuration={250}>
      <TooltipTrigger
        asChild
        // Closing the side panel gives the focus back to the card: only the keyboard opens it that way.
        onFocus={e => {
          if (!e.target.matches(":focus-visible")) e.preventDefault();
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        sideOffset={6}
        className="bg-sidebar text-sidebar-foreground border-sidebar-border pointer-events-none flex-col items-start gap-0.5 rounded-lg border px-3 py-2 shadow-md [&_.fill-primary]:hidden!"
      >
        <p dir="auto" className="text-sm font-semibold">{event.title}</p>
        <p className="text-sidebar-foreground/70">
          <span className="inline-block first-letter:uppercase">{fmt(start, "EEEE d MMMM yyyy")}</span>
          {" · "}
          <bdi dir="ltr" className="tabular-nums">{fmt(start, "HH:mm")} – {fmt(parseISO(event.endDate), "HH:mm")}</bdi>
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
