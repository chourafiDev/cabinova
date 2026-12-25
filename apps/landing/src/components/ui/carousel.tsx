"use client";

import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";
import * as React from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui's Carousel (Embla), as in admin-web, with plain buttons since the
 * landing has no Button component. The arrows sit where the caller puts them.
 */

type CarouselApi = UseEmblaCarouselType[1];
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>;
type CarouselOptions = UseCarouselParameters[0];
type CarouselPlugin = UseCarouselParameters[1];

type CarouselProps = {
	opts?: CarouselOptions;
	plugins?: CarouselPlugin;
	setApi?: (api: CarouselApi) => void;
};

type CarouselContextProps = {
	carouselRef: ReturnType<typeof useEmblaCarousel>[0];
	api: ReturnType<typeof useEmblaCarousel>[1];
	scrollPrev: () => void;
	scrollNext: () => void;
	canScrollPrev: boolean;
	canScrollNext: boolean;
};

const CarouselContext = React.createContext<CarouselContextProps | null>(null);

function useCarousel() {
	const context = React.useContext(CarouselContext);
	if (!context) throw new Error("useCarousel must be used within a <Carousel />");
	return context;
}

function Carousel({ opts, setApi, plugins, className, children, ...props }: React.ComponentProps<"div"> & CarouselProps) {
	const [carouselRef, api] = useEmblaCarousel({ ...opts, axis: "x" }, plugins);
	const [canScrollPrev, setCanScrollPrev] = React.useState(false);
	const [canScrollNext, setCanScrollNext] = React.useState(false);

	const onSelect = React.useCallback((api: CarouselApi) => {
		if (!api) return;
		setCanScrollPrev(api.canScrollPrev());
		setCanScrollNext(api.canScrollNext());
	}, []);

	const scrollPrev = React.useCallback(() => api?.scrollPrev(), [api]);
	const scrollNext = React.useCallback(() => api?.scrollNext(), [api]);

	const handleKeyDown = React.useCallback(
		(event: React.KeyboardEvent<HTMLDivElement>) => {
			if (event.key === "ArrowLeft") {
				event.preventDefault();
				scrollPrev();
			} else if (event.key === "ArrowRight") {
				event.preventDefault();
				scrollNext();
			}
		},
		[scrollPrev, scrollNext],
	);

	React.useEffect(() => {
		if (api && setApi) setApi(api);
	}, [api, setApi]);

	React.useEffect(() => {
		if (!api) return;
		// Initial arrow state on the next frame (no synchronous setState in an effect).
		const frame = requestAnimationFrame(() => onSelect(api));
		api.on("reInit", onSelect);
		api.on("select", onSelect);
		return () => {
			cancelAnimationFrame(frame);
			api.off("reInit", onSelect);
			api.off("select", onSelect);
		};
	}, [api, onSelect]);

	return (
		<CarouselContext.Provider value={{ carouselRef, api, scrollPrev, scrollNext, canScrollPrev, canScrollNext }}>
			<div onKeyDownCapture={handleKeyDown} className={cn("relative", className)} role="region" aria-roledescription="carousel" data-slot="carousel" {...props}>
				{children}
			</div>
		</CarouselContext.Provider>
	);
}

function CarouselContent({ className, ...props }: React.ComponentProps<"div">) {
	const { carouselRef } = useCarousel();
	return (
		<div ref={carouselRef} className="overflow-hidden" data-slot="carousel-content">
			<div className={cn("-ms-4 flex", className)} {...props} />
		</div>
	);
}

function CarouselItem({ className, ...props }: React.ComponentProps<"div">) {
	return <div role="group" aria-roledescription="slide" data-slot="carousel-item" className={cn("min-w-0 shrink-0 grow-0 basis-full ps-4", className)} {...props} />;
}

const ARROW = "grid size-11 place-items-center rounded-xl border bg-white transition-colors hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-40";

function CarouselPrevious({ className, ...props }: React.ComponentProps<"button">) {
	const { scrollPrev, canScrollPrev } = useCarousel();
	return (
		<button type="button" data-slot="carousel-previous" className={cn(ARROW, className)} disabled={!canScrollPrev} onClick={scrollPrev} {...props}>
			<IconChevronLeft className="size-4.5 rtl:rotate-180" />
			<span className="sr-only">Précédent</span>
		</button>
	);
}

function CarouselNext({ className, ...props }: React.ComponentProps<"button">) {
	const { scrollNext, canScrollNext } = useCarousel();
	return (
		<button type="button" data-slot="carousel-next" className={cn(ARROW, className)} disabled={!canScrollNext} onClick={scrollNext} {...props}>
			<IconChevronRight className="size-4.5 rtl:rotate-180" />
			<span className="sr-only">Suivant</span>
		</button>
	);
}

export { type CarouselApi, Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, useCarousel };
