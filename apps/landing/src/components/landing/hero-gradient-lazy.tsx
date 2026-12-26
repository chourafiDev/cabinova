"use client";

import dynamic from "next/dynamic";

/** The hero's WebGL gradient, loaded in the browser only (three.js stays out of the server render). */
export const HeroGradientLazy = dynamic(() => import("./hero-gradient"), { ssr: false });
