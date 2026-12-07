import type { AppointmentStatus } from "@/lib/appointments";
import type { TAnyColor } from "@/calendar/colors";

/** A practitioner (column filter / event owner). */
export interface IUser {
  id: string;
  name: string;
  picturePath: string | null;
}

/** An appointment, in the shape the vendored big-calendar views expect. */
export interface IEvent {
  id: string;
  startDate: string;
  endDate: string;
  /** Patient name */
  title: string;
  /** A palette colour, or an act's custom one ("#14b8a6"). */
  color: TAnyColor;
  /** Motif */
  description: string;
  user: IUser;
  status: AppointmentStatus;
  patient: {
    id: string;
    firstName: string;
    lastName: string;
    fileNumber: number;
    phone: string | null;
    noShows?: number;
  };
  reason: string | null;
  /** The act's short code ("CS"), shown before the patient on the cards. */
  reasonShort?: string | null;
  notes: string | null;
  /** Why the patient comes, typed at booking (shown in the dossier's Motif). */
  motif?: string | null;
}

export interface ICalendarCell {
  day: number;
  currentMonth: boolean;
  date: Date;
}
