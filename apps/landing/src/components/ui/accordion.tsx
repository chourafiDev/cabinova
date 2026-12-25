"use client";

import { Accordion as AccordionPrimitive } from "radix-ui";
import type * as React from "react";
import { IconPlus } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui's Accordion (Radix), with our plus icon instead of a chevron: it
 * turns into a × while the item is open. Pass `icon` to draw your own.
 */

function Accordion(props: React.ComponentProps<typeof AccordionPrimitive.Root>) {
	return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>) {
	return <AccordionPrimitive.Item data-slot="accordion-item" className={cn("border-b last:border-b-0", className)} {...props} />;
}

function AccordionTrigger({
	className,
	children,
	icon,
	...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger> & { icon?: React.ReactNode }) {
	return (
		<AccordionPrimitive.Header className="flex">
			<AccordionPrimitive.Trigger
				data-slot="accordion-trigger"
				className={cn(
					"focus-visible:ring-ring/50 flex flex-1 items-center justify-between gap-4 rounded-md py-5 text-start text-base font-medium transition-colors outline-none hover:text-primary focus-visible:ring-[3px] sm:text-lg [&[data-state=open]>svg]:rotate-45",
					className,
				)}
				{...props}
			>
				{children}
				{icon ?? <IconPlus className="text-muted-foreground size-5 shrink-0 transition-transform duration-200" />}
			</AccordionPrimitive.Trigger>
		</AccordionPrimitive.Header>
	);
}

function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Content>) {
	return (
		<AccordionPrimitive.Content
			data-slot="accordion-content"
			className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down overflow-hidden"
			{...props}
		>
			<div className={cn("text-muted-foreground pe-10 pb-5 text-[15px] leading-relaxed", className)}>{children}</div>
		</AccordionPrimitive.Content>
	);
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
