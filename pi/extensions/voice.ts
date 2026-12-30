/**
 * Voice dictation for Pi via WSLg PulseAudio + local whisper.cpp.
 *
 * Usage:
 *   /voice          start recording; run again to stop and transcribe
 *   /voice cancel   discard current recording
 *   Ctrl+Alt+V      same toggle as /voice
 *
 * Environment overrides:
 *   PI_VOICE_MODEL   path to ggml model (default ~/.local/share/pi-voice/ggml-base.en.bin)
 *   PI_VOICE_LANG    whisper language (default en)
 *   PI_VOICE_DEVICE  PulseAudio source (default @DEFAULT_SOURCE@)
 *   PI_VOICE_THREADS whisper threads (default 8)
 */

import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const MODEL_PATH =
	process.env.PI_VOICE_MODEL ||
	join(homedir(), ".local", "share", "pi-voice", "ggml-base.en.bin");
const LANGUAGE = process.env.PI_VOICE_LANG || "en";
const DEVICE = process.env.PI_VOICE_DEVICE || "@DEFAULT_SOURCE@";
const THREADS = process.env.PI_VOICE_THREADS || "8";

interface Recording {
	child: ChildProcess;
	file: string;
	exited: boolean;
	stderr: string;
}

function cleanupFile(file: string): void {
	try {
		unlinkSync(file);
	} catch {
		// best effort
	}
}

function peakAmplitude(file: string): number {
	const buf = readFileSync(file);
	const dataMarker = buf.indexOf("data");
	const start = dataMarker >= 0 ? dataMarker + 8 : 44;
	let peak = 0;
	for (let i = start; i + 1 < buf.length; i += 2) {
		const sample = Math.abs(buf.readInt16LE(i));
		if (sample > peak) peak = sample;
	}
	return peak;
}

function parseTranscript(stdout: string): string {
	return stdout
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line && !/^\[[A-Z_ ]+\]$/.test(line))
		.join(" ")
		.replace(/\s+/g, " ")
		.trim();
}

export default function (pi: ExtensionAPI) {
	let active: Recording | null = null;
	let transcribing = false;

	const clearStatus = (ctx: ExtensionContext) => ctx.ui.setStatus("voice", undefined);

	const stopRecorder = (rec: Recording): Promise<void> =>
		new Promise((resolve) => {
			if (rec.exited) {
				resolve();
				return;
			}
			let settled = false;
			const finish = () => {
				if (settled) return;
				settled = true;
				resolve();
			};
			rec.child.once("exit", finish);
			rec.child.kill("SIGINT");
			setTimeout(() => {
				if (!settled && !rec.exited) rec.child.kill("SIGTERM");
			}, 1500);
			setTimeout(() => {
				if (!settled) {
					if (!rec.exited) rec.child.kill("SIGKILL");
					finish();
				}
			}, 3500);
		});

	const startRecording = (ctx: ExtensionContext) => {
		if (!existsSync(MODEL_PATH)) {
			ctx.ui.notify(
				`Whisper model not found at ${MODEL_PATH}. Download it with:\n` +
					`mkdir -p ~/.local/share/pi-voice && curl -L -o ${MODEL_PATH} ` +
					`https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`,
				"error",
			);
			return;
		}

		const file = join(tmpdir(), `pi-voice-${Date.now()}.wav`);
		const child = spawn(
			"parecord",
			[
				`--device=${DEVICE}`,
				"--format=s16le",
				"--rate=16000",
				"--channels=1",
				"--file-format=wav",
				file,
			],
			{ stdio: ["ignore", "ignore", "pipe"] },
		);
		const rec: Recording = { child, file, exited: false, stderr: "" };
		active = rec;

		child.stderr?.on("data", (chunk: Buffer) => {
			rec.stderr += chunk.toString();
		});
		child.on("error", (err) => {
			rec.exited = true;
			if (active === rec) active = null;
			clearStatus(ctx);
			ctx.ui.notify(`Voice recording failed: ${err.message}`, "error");
		});
		child.on("exit", (code) => {
			rec.exited = true;
			if (active === rec && code && code !== 0) {
				active = null;
				clearStatus(ctx);
				ctx.ui.notify(
					`Recording exited with code ${code}${rec.stderr ? `: ${rec.stderr.trim()}` : ""}`,
					"error",
				);
			}
		});

		ctx.ui.setStatus("voice", "🎙 recording — /voice to stop");
		ctx.ui.notify("Recording… run /voice again to stop and transcribe.", "info");
	};

	const stopAndTranscribe = async (rec: Recording, ctx: ExtensionContext) => {
		transcribing = true;
		ctx.ui.setStatus("voice", "⏳ transcribing…");
		try {
			await stopRecorder(rec);
			if (active === rec) active = null;

			if (!existsSync(rec.file)) {
				ctx.ui.notify("No recording file was produced.", "error");
				return;
			}
			if (peakAmplitude(rec.file) < 200) {
				ctx.ui.notify("No speech detected (recording is silent).", "warning");
				return;
			}

			const result = await pi.exec(
				"whisper-cli",
				["-m", MODEL_PATH, "-f", rec.file, "-l", LANGUAGE, "-nt", "-np", "-t", THREADS],
				{ timeout: 180000 },
			);
			if (result.code !== 0) {
				ctx.ui.notify(
					`Transcription failed (code ${result.code}): ${result.stderr.trim() || result.stdout.trim()}`,
					"error",
				);
				return;
			}

			const transcript = parseTranscript(result.stdout);
			if (!transcript) {
				ctx.ui.notify("No speech detected.", "warning");
				return;
			}

			const existing = ctx.ui.getEditorText();
			const next = existing.trim().length > 0
				? `${existing.replace(/\s+$/, "")} ${transcript}`
				: transcript;
			ctx.ui.setEditorText(next);
			ctx.ui.notify(`Transcribed: ${transcript.slice(0, 80)}${transcript.length > 80 ? "…" : ""}`, "info");
		} finally {
			cleanupFile(rec.file);
			clearStatus(ctx);
			transcribing = false;
		}
	};

	const cancelRecording = async (ctx: ExtensionContext) => {
		if (!active) return;
		const rec = active;
		active = null;
		await stopRecorder(rec);
		cleanupFile(rec.file);
		clearStatus(ctx);
		ctx.ui.notify("Voice recording cancelled.", "info");
	};

	const toggleVoice = async (ctx: ExtensionContext) => {
		if (transcribing) {
			ctx.ui.notify("Still transcribing the previous recording…", "warning");
			return;
		}
		if (active) {
			await stopAndTranscribe(active, ctx);
			return;
		}
		startRecording(ctx);
	};

	pi.registerCommand("voice", {
		description: "Toggle speech-to-text dictation (run once to record, again to transcribe)",
		handler: async (args, ctx) => {
			const arg = args.trim().toLowerCase();
			if (arg === "cancel") {
				await cancelRecording(ctx);
				return;
			}
			await toggleVoice(ctx);
		},
	});

	pi.registerShortcut("ctrl+alt+v", {
		description: "Toggle voice dictation",
		handler: async (ctx) => {
			await toggleVoice(ctx);
		},
	});

	pi.on("session_shutdown", async () => {
		if (active) {
			const rec = active;
			active = null;
			await stopRecorder(rec);
			cleanupFile(rec.file);
		}
	});
}
