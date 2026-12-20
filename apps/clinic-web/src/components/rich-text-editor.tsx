"use client";

import TextAlign from "@tiptap/extension-text-align";
import { Color, FontFamily, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, type Editor, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import {
	type AppIcon,
	IconAlignCenter,
	IconAlignJustify,
	IconAlignLeft,
	IconAlignRight,
	IconBold,
	IconChevronDown,
	IconItalic,
	IconList,
	IconListOrdered,
	IconRedo,
	IconStrikethrough,
	IconUnderline,
	IconUndo,
} from "@/components/icons";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RICH_HEADINGS } from "@/lib/rich-text";
import { focusWithinRing } from "@/lib/focus-ring";
import { cn } from "@/lib/utils";

/** Fonts that print the same everywhere (clinic-api rich-text.ts FONT_FAMILY keeps only these). */
const FONTS = [
	{ label: "Arial", value: "Arial, sans-serif" },
	{ label: "Georgia", value: "Georgia, serif" },
	{ label: "Times New Roman", value: "'Times New Roman', serif" },
	{ label: "Verdana", value: "Verdana, sans-serif" },
	{ label: "Tahoma", value: "Tahoma, sans-serif" },
	{ label: "Courier New", value: "'Courier New', monospace" },
	{ label: "Comic Sans MS", value: "'Comic Sans MS', cursive" },
];

/** Text colours: dark enough to read once printed. */
const COLORS = ["#1f2041", "#0f766e", "#0e7490", "#1d4ed8", "#4338ca", "#613f75", "#be123c", "#b45309", "#15803d", "#52525b"];

/** Saved text gives the font back with its own quotes ("Times New Roman"). */
const unquote = (font: string) => font.replace(/['"]/g, "");

const LEVELS = [1, 2, 3, 4, 5, 6] as const;
type Level = (typeof LEVELS)[number];

/**
 * Formatted text for printed documents (certificates): titles 1 to 6,
 * bold, italic, underline, a colour, a font, alignment and lists — what the
 * API keeps when it cleans the HTML, nothing more. `value` may change from outside (a model applied).
 */
export function RichTextEditor({
	value,
	onChange,
	id,
	className,
	minHeight = "min-h-56",
	bare = false,
	dir,
}: {
	value: string;
	onChange: (html: string) => void;
	id?: string;
	className?: string;
	minHeight?: string;
	/** No box of its own: it fills a card that already has one (the card shows the focus). */
	bare?: boolean;
	/** Written right to left (the Arabic side of a letterhead). */
	dir?: "ltr" | "rtl" | "auto";
}) {
	// What the editor last reported: a different value comes from outside.
	const emitted = useRef(value);
	const editor = useEditor({
		immediatelyRender: false,
		extensions: [
			StarterKit.configure({
				heading: { levels: [...LEVELS] },
				code: false,
				codeBlock: false,
				blockquote: false,
				horizontalRule: false,
				link: false,
			}),
			TextAlign.configure({ types: ["heading", "paragraph"] }),
			TextStyle,
			Color,
			FontFamily,
		],
		content: value,
		editorProps: {
			attributes: {
				...(id && { id }),
				...(dir && { dir }),
				class: cn(
					RICH_HEADINGS,
					"px-4 py-3 text-sm leading-relaxed outline-none [&_li]:mb-0.5 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:ps-6",
					minHeight,
				),
			},
		},
		onUpdate: ({ editor: e }) => {
			emitted.current = e.getHTML();
			onChange(emitted.current);
		},
	});

	useEffect(() => {
		if (!editor || value === emitted.current) return;
		emitted.current = value;
		editor.commands.setContent(value, { emitUpdate: false });
	}, [editor, value]);

	return (
		<div
			className={cn(
				"@container",
				bare
					? "overflow-hidden"
					: cn("bg-background border-input overflow-hidden rounded-lg border", focusWithinRing),
				className,
			)}
		>
			{editor && <Toolbar editor={editor} />}
			<EditorContent editor={editor} />
		</div>
	);
}

function Toolbar({ editor }: { editor: Editor }) {
	const t = useTranslations("common.editor");
	const state = useEditorState({
		editor,
		selector: ({ editor: e }) => ({
			bold: e.isActive("bold"),
			italic: e.isActive("italic"),
			underline: e.isActive("underline"),
			strike: e.isActive("strike"),
			bulletList: e.isActive("bulletList"),
			orderedList: e.isActive("orderedList"),
			left: e.isActive({ textAlign: "left" }),
			center: e.isActive({ textAlign: "center" }),
			right: e.isActive({ textAlign: "right" }),
			justify: e.isActive({ textAlign: "justify" }),
			level: (LEVELS.find((level) => e.isActive("heading", { level })) ?? 0) as Level | 0,
			font: (e.getAttributes("textStyle").fontFamily as string | undefined) ?? "",
			color: (e.getAttributes("textStyle").color as string | undefined) ?? "",
			undo: e.can().undo(),
			redo: e.can().redo(),
		}),
	});
	const chain = () => editor.chain().focus();
	const font = FONTS.find((f) => unquote(f.value) === unquote(state.font));
	const groups: { key: string; icon: AppIcon; active?: boolean; disabled?: boolean; run: () => void }[][] = [
		[
			{ key: "bold", icon: IconBold, active: state.bold, run: () => chain().toggleBold().run() },
			{ key: "italic", icon: IconItalic, active: state.italic, run: () => chain().toggleItalic().run() },
			{ key: "underline", icon: IconUnderline, active: state.underline, run: () => chain().toggleUnderline().run() },
			{ key: "strike", icon: IconStrikethrough, active: state.strike, run: () => chain().toggleStrike().run() },
		],
		[
			{ key: "left", icon: IconAlignLeft, active: state.left, run: () => chain().setTextAlign("left").run() },
			{ key: "center", icon: IconAlignCenter, active: state.center, run: () => chain().setTextAlign("center").run() },
			{ key: "right", icon: IconAlignRight, active: state.right, run: () => chain().setTextAlign("right").run() },
			{ key: "justify", icon: IconAlignJustify, active: state.justify, run: () => chain().setTextAlign("justify").run() },
		],
		[
			{ key: "bulletList", icon: IconList, active: state.bulletList, run: () => chain().toggleBulletList().run() },
			{ key: "orderedList", icon: IconListOrdered, active: state.orderedList, run: () => chain().toggleOrderedList().run() },
		],
		[
			{ key: "undo", icon: IconUndo, disabled: !state.undo, run: () => chain().undo().run() },
			{ key: "redo", icon: IconRedo, disabled: !state.redo, run: () => chain().redo().run() },
		],
	];

	return (
		<div className="bg-muted/40 flex flex-wrap items-center gap-x-0.5 gap-y-1 border-b px-1.5 py-1.5 @md:gap-x-0.5 @md:gap-y-0.5 @md:py-1" role="toolbar" aria-label={t("toolbar")}>
			<div className="flex w-full gap-1 border-b pb-1.5 @md:me-0.5 @md:w-auto @md:gap-0.5 @md:border-b-0 @md:border-e @md:pe-1 @md:pb-0">
				<Menu
					label={t("block")}
					current={state.level ? t("heading", { level: state.level }) : t("paragraph")}
					value={String(state.level)}
					width="min-w-0 flex-1 @md:w-36 @md:flex-none"
					onChange={(v) => {
						const level = Number(v) as Level | 0;
						if (level === 0) chain().setParagraph().run();
						else chain().setHeading({ level }).run();
					}}
					options={[
						{ value: "0", label: t("paragraph") },
						...LEVELS.map((level) => ({ value: String(level), label: t("heading", { level }) })),
					]}
				/>
				<Menu
					label={t("font")}
					current={font?.label ?? t("fontDefault")}
					value={font?.value ?? ""}
					width="min-w-0 flex-1 @md:w-28 @md:flex-none"
					onChange={(v) => (v ? chain().setFontFamily(v).run() : chain().unsetFontFamily().run())}
					options={[
						{ value: "", label: t("fontDefault") },
						...FONTS.map((f) => ({ value: f.value, label: f.label, style: { fontFamily: f.value } })),
					]}
				/>
				<ColorPicker
					color={state.color}
					onChange={(c) => (c ? chain().setColor(c).run() : chain().unsetColor().run())}
				/>
			</div>
			{groups.map((group, i) => (
				<div key={group[0].key} className={cn("flex gap-0 @md:gap-0.5", i > 0 && "ms-1 @md:border-s @md:ps-1 @md:ms-0.5")}>
					{group.map(({ key, icon: Icon, active, disabled, run }) => (
						<button
							key={key}
							type="button"
							title={t(key)}
							aria-label={t(key)}
							aria-pressed={active}
							disabled={disabled}
							onMouseDown={(e) => e.preventDefault()}
							onClick={run}
							className={cn(
								"text-muted-foreground hover:bg-accent hover:text-foreground flex size-6 items-center justify-center rounded-md transition-colors disabled:opacity-40 @md:size-7",
								active && "bg-accent text-foreground",
							)}
						>
							<Icon className="size-4" />
						</button>
					))}
				</div>
			))}
		</div>
	);
}

/** A toolbar menu: the current choice as its label (« Titre 2 », « Georgia »). */
function Menu({
	label,
	current,
	value,
	width,
	options,
	onChange,
}: {
	label: string;
	current: string;
	value: string;
	width: string;
	options: { value: string; label: string; style?: React.CSSProperties }[];
	onChange: (value: string) => void;
}) {
	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger
				title={label}
				aria-label={label}
				onMouseDown={(e) => e.preventDefault()}
				className={cn(
					"text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent flex h-7 items-center justify-between gap-1 rounded-md px-2 text-xs font-medium",
					width,
				)}
			>
				<span className="truncate">{current}</span>
				<IconChevronDown className="size-3.5 shrink-0" />
			</DropdownMenuTrigger>
			<DropdownMenuContent className="w-44" onCloseAutoFocus={(e) => e.preventDefault()}>
				<DropdownMenuRadioGroup value={value} onValueChange={onChange}>
					{options.map((o) => (
						<DropdownMenuRadioItem key={o.value} value={o.value} style={o.style}>
							{o.label}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** « A » over a bar in the current colour; the swatches, or back to the default. */
function ColorPicker({ color, onChange }: { color: string; onChange: (color: string | null) => void }) {
	const t = useTranslations("common.editor");
	return (
		<Popover>
			<PopoverTrigger
				title={t("color")}
				aria-label={t("color")}
				onMouseDown={(e) => e.preventDefault()}
				className="text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent flex size-7 flex-col items-center justify-center rounded-md"
			>
				<span className="text-sm leading-none font-semibold">A</span>
				<span className="mt-0.5 h-1 w-4 rounded-full" style={{ backgroundColor: color || "currentColor" }} />
			</PopoverTrigger>
			<PopoverContent className="w-auto p-2" align="start" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}>
				<div className="grid grid-cols-5 gap-1.5">
					{COLORS.map((c) => (
						<button
							key={c}
							type="button"
							aria-label={c}
							aria-pressed={c === color}
							onClick={() => onChange(c)}
							className={cn(
								"ring-offset-background size-6 rounded-full ring-offset-2",
								c === color && "ring-foreground ring-2",
							)}
							style={{ backgroundColor: c }}
						/>
					))}
				</div>
				<button
					type="button"
					onClick={() => onChange(null)}
					className="text-muted-foreground hover:bg-accent hover:text-foreground mt-2 w-full rounded-md px-2 py-1 text-start text-xs"
				>
					{t("colorDefault")}
				</button>
			</PopoverContent>
		</Popover>
	);
}
