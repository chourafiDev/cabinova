import {
  Building,
  Calendar,
  CalendarTick,
  Card,
  Chart,
  ClipboardText,
  Devices,
  DocumentText,
  Driver,
  EyeSlash,
  Hashtag,
  InfoCircle,
  Key,
  LampCharge,
  Layer,
  Lifebuoy,
  Location,
  Login,
  MagicStar,
  Money,
  PlayCircle,
  Profile2User,
  Receipt,
  SearchNormal1,
  Setting2,
  ShieldTick,
  Sms,
  Timer1,
  UserRemove,
  Warning2,
  Clock,
  Health,
  Hospital,
  Messages2,
  Notification,
  Profile,
  Star1,
  TickCircle,
  Translate,
  UserTick,
  Moon,
  Sun1,
  ArrowLeft,
  ArrowRight,
  ArrowDown2,
  ArrowLeft2,
  ArrowRight2,
  QuoteUp,
  HamburgerMenu,
  Add,
  Minus,
  Flash,
  type Icon,
  type IconProps,
} from "iconsax-reactjs";
import type { ComponentType, SVGProps } from "react";
import { LuCheck, LuCornerDownLeft, LuLoader, LuX } from "react-icons/lu";

/**
 * Every icon the app shows comes from here, so the set and its style change
 * in one place (lint keeps icon packages out of the rest of the code).
 */
export type AppIcon = ComponentType<SVGProps<SVGSVGElement>>;

/**
 * Iconsax in its "Outline" style, the only style on the website. Sized by
 * CSS (`size-4`, `[&>svg]:size-4`) and colored by the text (currentColor).
 */
function outline(Glyph: Icon): AppIcon {
  const OutlineIcon = (props: Omit<IconProps, "variant">) => <Glyph variant="Outline" aria-hidden {...props} />;
  OutlineIcon.displayName = `Outline(${Glyph.displayName ?? "Icon"})`;
  return OutlineIcon;
}

export const IconAlertCircle = outline(Warning2);
export const IconBuilding = outline(Building);
export const IconCalendar = outline(Calendar);
export const IconCalendarCheck = outline(CalendarTick);
export const IconCard = outline(Card);
export const IconChart = outline(Chart);
export const IconClipboard = outline(ClipboardText);
export const IconDevices = outline(Devices);
export const IconDocument = outline(DocumentText);
/** Solid, for section pills (like the sparkle). */
export const IconDocumentSolid: AppIcon = (props) => <DocumentText variant="Bold" aria-hidden {...(props as Omit<IconProps, "variant">)} />;
export const IconEyeOff = outline(EyeSlash);
export const IconHash = outline(Hashtag);
export const IconHistory = outline(Timer1);
export const IconIdea = outline(LampCharge);
export const IconInfo = outline(InfoCircle);
export const IconKey = outline(Key);
export const IconLayers = outline(Layer);
export const IconLocation = outline(Location);
export const IconLogin = outline(Login);
export const IconMail = outline(Sms);
export const IconMoney = outline(Money);
export const IconPlay = outline(PlayCircle);
export const IconReceipt = outline(Receipt);
export const IconSearch = outline(SearchNormal1);
export const IconServer = outline(Driver);
export const IconSettings = outline(Setting2);
export const IconShieldCheck = outline(ShieldTick);
/** The one exception to Outline: the solid sparkle in the section pills. */
export const IconSparkles: AppIcon = (props) => <MagicStar variant="Bold" aria-hidden {...(props as Omit<IconProps, "variant">)} />;
export const IconSupport = outline(Lifebuoy);
export const IconUserRemove = outline(UserRemove);
export const IconUsers = outline(Profile2User);
export const IconMoon = outline(Moon);
export const IconSun = outline(Sun1);
export const IconBell = outline(Notification);
export const IconChat = outline(Messages2);
export const IconCheckCircle = outline(TickCircle);
export const IconClock = outline(Clock);
export const IconHealth = outline(Health);
export const IconHospital = outline(Hospital);
export const IconLanguage = outline(Translate);
export const IconProfile = outline(Profile);
export const IconStar = outline(Star1);
export const IconUserCheck = outline(UserTick);

export const IconArrowLeft = outline(ArrowLeft);
export const IconArrowRight = outline(ArrowRight);
export const IconChevronDown = outline(ArrowDown2);
export const IconChevronRight = outline(ArrowRight2);
export const IconChevronLeft = outline(ArrowLeft2);
export const IconQuote = outline(QuoteUp);
/** Rating stars are filled, like the sparkle: an outline star reads as « empty ». */
export const IconStarFilled: AppIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6z" strokeLinejoin="round" />
  </svg>
);
export const IconMenu = outline(HamburgerMenu);
export const IconPlus = outline(Add);
export const IconMinus = outline(Minus);
export const IconFlash = outline(Flash);

// Iconsax has no plain tick, close, spinner or "enter" key: Lucide's thin
// outline glyphs stand in.
export const IconCheck: AppIcon = LuCheck;
export const IconClose: AppIcon = LuX;
export const IconEnter: AppIcon = LuCornerDownLeft;
export const IconSpinner: AppIcon = LuLoader;

/* Brand marks for the social links (Iconsax and Lucide have none). */
export { FaFacebookF as IconFacebook, FaInstagram as IconInstagram, FaLinkedinIn as IconLinkedin, FaXTwitter as IconX } from "react-icons/fa6";
