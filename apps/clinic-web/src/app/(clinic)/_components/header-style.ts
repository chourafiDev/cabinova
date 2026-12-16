/**
 * The white controls of the top bar (search, notifications, theme), on the
 * sidebar's plum: pills with a soft lift, pressed in on click.
 */
const LIFT =
	"rounded-full border-transparent shadow-[0_1px_2px_rgb(0_0_0/0.3),0_4px_12px_-4px_rgb(0_0_0/0.35),inset_0_-1px_0_rgb(0_0_0/0.06)] transition-[background-color,transform] active:scale-95 focus-visible:ring-white/40";

export const HEADER_CONTROL = `${LIFT} bg-white text-[var(--ink)] hover:bg-white/90 hover:text-[var(--ink)]`;

/** The coloured chips (Réunion, Inbox, the waiting room): same pill, one colour each. */
export const HEADER_CHIP = `${LIFT} h-9 gap-2 px-4 font-medium`;
