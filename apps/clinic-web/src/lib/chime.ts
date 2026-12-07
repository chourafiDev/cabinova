/** How long the chime lasts, in seconds. */
const DURATION = 4;
/** One "ding-dong" every second: four of them in all. */
const EVERY = 1;

/**
 * A two-note chime repeated for 4 seconds, made in the browser (no sound
 * file): played when a doctor's quick message pops up, long enough to be
 * heard from the desk. Browsers only allow sound once the person has
 * clicked or typed on the page; before that it stays silent.
 */
export function playChime() {
	try {
		const AudioCtx =
			window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return;
		const ctx = new AudioCtx();
		const notes = [
			{ freq: 880, at: 0 },
			{ freq: 1318.5, at: 0.16 },
		];
		for (let round = 0; round * EVERY < DURATION; round++) {
			for (const { freq, at } of notes) {
				const osc = ctx.createOscillator();
				const gain = ctx.createGain();
				osc.type = "sine";
				osc.frequency.value = freq;
				const start = ctx.currentTime + round * EVERY + at;
				// The last round rings out to the end of the 4 seconds.
				const ring = round * EVERY + 1 >= DURATION ? 0.8 : 0.6;
				gain.gain.setValueAtTime(0.0001, start);
				gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
				gain.gain.exponentialRampToValueAtTime(0.0001, start + ring);
				osc.connect(gain).connect(ctx.destination);
				osc.start(start);
				osc.stop(start + ring + 0.05);
			}
		}
		setTimeout(() => void ctx.close(), (DURATION + 0.5) * 1000);
	} catch {
		// No sound: the card still shows.
	}
}
