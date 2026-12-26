"use client";

import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { useReducedMotion } from "motion/react";

/*
 * The hero stage's background: a slow, smooth WebGL gradient (ShaderGradient,
 * shadergradient.co) in the site's violet, a deep ink and a touch of yellow.
 * It renders only once near the screen (lazyLoad), uses the built-in 3D light
 * so nothing is fetched from elsewhere, and stands still with reduced motion.
 * Loaded on the client only (see hero.tsx); the plain background colour shows
 * until it is ready.
 */
export default function HeroGradient() {
	const reduce = useReducedMotion();
	return (
		<ShaderGradientCanvas
			className="pointer-events-none absolute inset-0"
			style={{ position: "absolute", inset: 0 }}
			pointerEvents="none"
			pixelDensity={1}
			fov={45}
			lazyLoad
		>
			<ShaderGradient
				control="props"
				type="waterPlane"
				animate={reduce ? "off" : "on"}
				uTime={0.2}
				uSpeed={0.12}
				uStrength={2.4}
				uDensity={1.3}
				uFrequency={5.5}
				uAmplitude={1}
				positionX={0}
				positionY={0}
				positionZ={0}
				rotationX={50}
				rotationY={0}
				rotationZ={-60}
				color1="#5B45BF"
				color2="#2E2475"
				color3="#FFF480"
				reflection={0.1}
				cAzimuthAngle={180}
				cPolarAngle={80}
				cDistance={2.8}
				cameraZoom={9.1}
				lightType="3d"
				brightness={1.3}
				grain="off"
			/>
		</ShaderGradientCanvas>
	);
}
