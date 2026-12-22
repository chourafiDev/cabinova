"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { IconArrowLeft, IconArrowUp, IconClose, IconEdit, IconHistory, IconSparkles, IconSpinner, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { DOCK_SOLID } from "./dock-style";

type Message = { id: string; role: "user" | "assistant"; content: string };
type ConversationRow = { id: string; title: string; updatedAt: string };

const SUGGESTIONS = ["waiting", "today", "collected", "unpaid", "patient", "howTo"] as const;

/**
 * The assistant, from the floating dock (only when the cabinet's offer
 * includes it): a side panel where a staff member asks about the cabinet;
 * DeepSeek answers from its administrative data (read-only, within their
 * rights and space, never medical) and points to the right page. Past
 * conversations are kept 30 days.
 */
export function AssistantDockButton({ onOpen }: { onOpen: () => void }) {
	const t = useTranslations("assistant");
	return (
		<Button type="button" onClick={onOpen} className={cn(DOCK_SOLID, "bg-warning hover:bg-warning/90 px-3 text-[var(--ink)]")} title={t("title")}>
			<IconSparkles />
			<span className="hidden sm:inline">{t("button")}</span>
		</Button>
	);
}

/** The panel itself: mounted by the dock, outside its fold-out, so folding the dock keeps it open. */
export function AssistantSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent showCloseButton={false} className="w-full gap-0 p-0 data-[side=right]:sm:max-w-[460px]">
				{open && <AssistantChat />}
			</SheetContent>
		</Sheet>
	);
}

function AssistantChat() {
	const t = useTranslations("assistant");
	const fmt = useFormat();
	const queryClient = useQueryClient();
	const [conversationId, setConversationId] = useState<string | null>(null);
	const [messages, setMessages] = useState<Message[]>([]);
	const [draft, setDraft] = useState("");
	const [view, setView] = useState<"chat" | "history">("chat");
	const end = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLTextAreaElement>(null);

	const history = useQuery({
		queryKey: ["assistant", "conversations"],
		queryFn: () => api<ConversationRow[]>("/assistant/conversations"),
		enabled: view === "history",
	});

	const ask = useMutation({
		mutationFn: (message: string) =>
			api<{ conversationId: string; answer: string }>("/assistant/messages", {
				method: "POST",
				body: JSON.stringify({ message, ...(conversationId && { conversationId }) }),
			}),
		onSuccess: (r) => {
			setConversationId(r.conversationId);
			setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", content: r.answer }]);
			void queryClient.invalidateQueries({ queryKey: ["assistant", "conversations"] });
		},
		onError: (err, message) => {
			// The question comes back to the box, to try again.
			setMessages((m) => m.slice(0, -1));
			setDraft(message);
			toast.error(err instanceof Error ? err.message : t("error"));
		},
	});

	useEffect(() => {
		end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
	}, [messages.length, ask.isPending]);

	const send = (text = draft) => {
		const message = text.trim();
		if (message.length < 2 || ask.isPending) return;
		setMessages((m) => [...m, { id: `u-${Date.now()}`, role: "user", content: message }]);
		setDraft("");
		ask.mutate(message);
	};

	const openConversation = async (id: string) => {
		try {
			const c = await api<{ id: string; messages: Message[] }>(`/assistant/conversations/${id}`);
			setConversationId(c.id);
			setMessages(c.messages);
			setView("chat");
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		}
	};
	const remove = async (id: string) => {
		try {
			await api(`/assistant/conversations/${id}`, { method: "DELETE" });
			if (id === conversationId) reset();
			toast.success(t("deleted"));
			void queryClient.invalidateQueries({ queryKey: ["assistant", "conversations"] });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		}
	};
	const reset = () => {
		setConversationId(null);
		setMessages([]);
		setView("chat");
		setTimeout(() => input.current?.focus(), 0);
	};

	return (
		<div className="flex h-full min-h-0 flex-col">
			<header className="flex items-center gap-3 border-b px-4 py-3">
				{view === "history" ? (
					<Button
						variant="ghost"
						size="icon"
						className="size-9 shrink-0 rounded-full"
						onClick={() => setView("chat")}
						aria-label={t("back")}
						title={t("back")}
					>
						<IconArrowLeft className="rtl:rotate-180" />
					</Button>
				) : (
					<span className="from-primary flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br to-[color-mix(in_oklab,var(--primary)_60%,var(--brand))] text-white shadow-sm">
						<IconSparkles className="size-4" />
					</span>
				)}
				<div className="min-w-0 flex-1">
					<SheetTitle className="truncate text-[15px] leading-tight font-semibold">
						{view === "history" ? t("history") : t("title")}
					</SheetTitle>
					<SheetDescription className="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-xs">
						{view === "history" ? (
							t("historyHint")
						) : (
							<>
								<span className="size-1.5 rounded-full bg-emerald-500" />
								{t("online")}
								<span aria-hidden>·</span>
								{t("readOnlyShort")}
							</>
						)}
					</SheetDescription>
				</div>
				<div className="flex shrink-0 items-center gap-0.5">
					{view === "chat" && (
						<Button
							variant="ghost"
							size="icon"
							className="text-muted-foreground size-8 rounded-full"
							onClick={() => setView("history")}
							aria-label={t("history")}
							title={t("history")}
						>
							<IconHistory />
						</Button>
					)}
					<Button
						variant="ghost"
						size="icon"
						className="text-muted-foreground size-8 rounded-full"
						onClick={reset}
						disabled={view === "chat" && messages.length === 0}
						aria-label={t("new")}
						title={t("new")}
					>
						<IconEdit />
					</Button>
					<SheetClose asChild>
						<Button
							variant="ghost"
							size="icon"
							className="text-muted-foreground size-8 rounded-full"
							aria-label={t("close")}
							title={t("close")}
						>
							<IconClose />
						</Button>
					</SheetClose>
				</div>
			</header>

			{view === "history" ? (
				<div className="min-h-0 flex-1 overflow-y-auto p-3">
					{history.isPending ? (
						<p className="text-muted-foreground flex justify-center py-10">
							<IconSpinner className="animate-spin" />
						</p>
					) : !history.data?.length ? (
						<p className="text-muted-foreground py-10 text-center text-sm">{t("noHistory")}</p>
					) : (
						<ul className="grid gap-1">
							{history.data.map((c) => (
								<li key={c.id} className="group flex items-center gap-1">
									<button
										type="button"
										onClick={() => openConversation(c.id)}
										className={cn(
											"hover:bg-muted grid min-w-0 flex-1 rounded-lg px-3 py-2 text-start",
											c.id === conversationId && "bg-muted",
										)}
									>
										<span className="truncate text-sm font-medium">{c.title}</span>
										<span className="text-muted-foreground text-xs">{fmt.date(c.updatedAt, { hour: "2-digit", minute: "2-digit" })}</span>
									</button>
									<Button
										variant="ghost"
										size="icon"
										className="text-muted-foreground size-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
										aria-label={t("delete")}
										title={t("delete")}
										onClick={() => remove(c.id)}
									>
										<IconTrash />
									</Button>
								</li>
							))}
						</ul>
					)}
				</div>
			) : (
				<>
					<div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
						{messages.length === 0 ? (
							<div className="grid gap-4 py-6">
								<p className="text-muted-foreground text-sm">{t("hint")}</p>
								<div className="grid gap-2">
									<p className="text-muted-foreground text-xs font-medium">{t("suggestions.title")}</p>
									{SUGGESTIONS.map((s) => (
										<button
											key={s}
											type="button"
											onClick={() => send(t(`suggestions.${s}`))}
											className="hover:border-primary/40 hover:bg-primary/5 rounded-lg border px-3 py-2 text-start text-sm transition-colors"
										>
											{t(`suggestions.${s}`)}
										</button>
									))}
								</div>
							</div>
						) : (
							<div className="grid gap-4">
								{messages.map((m) =>
									m.role === "user" ? (
										<div key={m.id} className="flex justify-end">
											<p className="bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-ee-md px-3.5 py-2 text-sm whitespace-pre-wrap">
												{m.content}
											</p>
										</div>
									) : (
										<div key={m.id} className="flex gap-2.5">
											<span className="bg-primary/10 text-primary mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full">
												<IconSparkles className="size-3.5" />
											</span>
											<div className="min-w-0 flex-1 text-sm leading-relaxed">
												<Markdown text={m.content} />
											</div>
										</div>
									),
								)}
								{ask.isPending && (
									<div className="text-muted-foreground flex items-center gap-2.5 text-sm">
										<span className="bg-primary/10 text-primary flex size-7 items-center justify-center rounded-full">
											<IconSpinner className="size-3.5 animate-spin" />
										</span>
										{t("thinking")}
									</div>
								)}
								<div ref={end} />
							</div>
						)}
					</div>

					<form
						className="border-t p-3"
						onSubmit={(e) => {
							e.preventDefault();
							send();
						}}
					>
						<div className="bg-card focus-within:border-ring flex items-end gap-2 rounded-xl border p-1.5 ps-3">
							<Textarea
								ref={input}
								value={draft}
								onChange={(e) => setDraft(e.target.value)}
								onKeyDown={(e) => {
									// Enter sends, Shift+Enter goes to the next line.
									if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
										e.preventDefault();
										send();
									}
								}}
								placeholder={t("placeholder")}
								aria-label={t("placeholder")}
								rows={1}
								maxLength={2000}
								className="max-h-32 min-h-9 resize-none border-0 bg-transparent p-0 py-1.5 shadow-none focus-visible:ring-0"
							/>
							<Button
								type="submit"
								size="icon"
								className="size-8 shrink-0 rounded-lg"
								disabled={ask.isPending || draft.trim().length < 2}
								aria-label={t("send")}
								title={t("send")}
							>
								{ask.isPending ? <IconSpinner className="animate-spin" /> : <IconArrowUp />}
							</Button>
						</div>
						<p className="text-muted-foreground mt-2 text-center text-[11px]">{t("readOnly")}</p>
					</form>
				</>
			)}
		</div>
	);
}

/**
 * The answers' Markdown, as React elements (never raw HTML): paragraphs,
 * "-" / "1." lists, headings, **bold**, `code` and [links](…). App ("/…")
 * and outside links open in a new tab; anything else stays plain text.
 */
function Markdown({ text }: { text: string }) {
	const blocks: React.ReactNode[] = [];
	let list: { ordered: boolean; items: string[] } | null = null;
	let para: string[] = [];
	const flushPara = () => {
		if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(" "))}</p>);
		para = [];
	};
	const flushList = () => {
		if (!list) return;
		const items = list.items.map((x, i) => <li key={i}>{inline(x)}</li>);
		blocks.push(
			list.ordered ? (
				<ol key={blocks.length} className="list-decimal space-y-1 ps-5">
					{items}
				</ol>
			) : (
				<ul key={blocks.length} className="list-disc space-y-1 ps-5">
					{items}
				</ul>
			),
		);
		list = null;
	};
	for (const raw of text.split("\n")) {
		const line = raw.trimEnd();
		const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
		const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
		const heading = /^#{1,6}\s+(.*)$/.exec(line);
		if (bullet || numbered) {
			flushPara();
			const ordered = !!numbered;
			if (list && list.ordered !== ordered) flushList();
			list ??= { ordered, items: [] };
			list.items.push((bullet ?? numbered)![1]);
		} else if (heading) {
			flushPara();
			flushList();
			blocks.push(
				<p key={blocks.length} className="font-semibold">
					{inline(heading[1])}
				</p>,
			);
		} else if (!line.trim()) {
			flushPara();
			flushList();
		} else {
			flushList();
			para.push(line.trim());
		}
	}
	flushPara();
	flushList();
	return <div className="grid gap-2">{blocks}</div>;
}

/** **bold**, `code` and [text](href) inside a line. */
function inline(text: string): React.ReactNode[] {
	const out: React.ReactNode[] = [];
	const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
	let last = 0;
	for (let m = re.exec(text); m; m = re.exec(text)) {
		if (m.index > last) out.push(text.slice(last, m.index));
		const key = `${m.index}`;
		if (m[1]) out.push(<strong key={key}>{m[1]}</strong>);
		else if (m[2])
			out.push(
				<code key={key} className="bg-muted rounded px-1 py-0.5 text-[0.85em]">
					{m[2]}
				</code>,
			);
		else {
			const href = m[4];
			// Every link opens in a new tab, so the conversation stays where it is.
			if ((href.startsWith("/") && !href.startsWith("//")) || /^https?:\/\//.test(href))
				out.push(
					<a
						key={key}
						href={href}
						target="_blank"
						rel="noreferrer noopener"
						className="text-primary font-medium underline-offset-2 hover:underline"
					>
						{m[3]}
					</a>,
				);
			else out.push(m[3]);
		}
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push(text.slice(last));
	return out.map((x, i) => <Fragment key={i}>{x}</Fragment>);
}
