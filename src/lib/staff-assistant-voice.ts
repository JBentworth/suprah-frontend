/**
 * Browser TTS / mic helpers for the staff assistant.
 * Pure functions so unit tests can cover cancellation and Safari MIME choice
 * without mounting React.
 */

export const STAFF_ASSISTANT_RECORDER_MIME_CANDIDATES = [
  "audio/mp4",
  "audio/webm;codecs=opus",
  "audio/webm",
] as const

export type StaffAssistantMicBlockReason = "yapline" | "meet" | "telnyx" | null

export interface StaffAssistantMicOccupancy {
  yaplineHoldsMic?: boolean
  meetHoldsMic?: boolean
  telnyxHoldsMic?: boolean
}

export function pickStaffAssistantRecorderMimeType(
  isTypeSupported?: (type: string) => boolean,
): string | undefined {
  if (!isTypeSupported) return undefined
  return STAFF_ASSISTANT_RECORDER_MIME_CANDIDATES.find((type) => {
    try {
      return isTypeSupported(type)
    } catch {
      return false
    }
  })
}

export function staffAssistantAudioFilename(mimeType?: string): string {
  if (mimeType?.includes("mp4")) return "staff-assistant.m4a"
  if (mimeType?.includes("webm")) return "staff-assistant.webm"
  return "staff-assistant.audio"
}

export function cancelStaffAssistantSpeech(
  synth?: { cancel?: () => void } | null,
): boolean {
  if (!synth || typeof synth.cancel !== "function") return false
  try {
    synth.cancel()
    return true
  } catch {
    return false
  }
}

export function staffAssistantMicBlockReason(
  occupancy: StaffAssistantMicOccupancy,
): StaffAssistantMicBlockReason {
  if (occupancy.telnyxHoldsMic) return "telnyx"
  if (occupancy.meetHoldsMic) return "meet"
  if (occupancy.yaplineHoldsMic) return "yapline"
  return null
}

export function staffAssistantMicBlockedMessage(reason: StaffAssistantMicBlockReason): string | null {
  if (reason === "telnyx") return "Finish the phone call before using the assistant mic."
  if (reason === "meet") return "Suprah Meet is using the microphone."
  if (reason === "yapline") return "YapLine is using the microphone."
  return null
}

export function canUseStaffAssistantSpeechSynthesis(
  synth?: { speak?: unknown; cancel?: unknown } | null,
): boolean {
  return Boolean(synth && typeof synth.speak === "function")
}

export function canUseStaffAssistantMediaRecorder(
  mediaRecorder: unknown,
  getUserMedia?: unknown,
): boolean {
  return typeof mediaRecorder === "function" && typeof getUserMedia === "function"
}

export function listStaffAssistantBrowserVoices(
  voices: Array<{ voiceURI?: string; name?: string; lang?: string; default?: boolean }> | null | undefined,
): Array<{ voiceURI: string; name: string; lang: string; default: boolean }> {
  if (!Array.isArray(voices)) return []
  return voices
    .map((voice) => ({
      voiceURI: String(voice.voiceURI || voice.name || ""),
      name: String(voice.name || voice.voiceURI || "Voice"),
      lang: String(voice.lang || ""),
      default: Boolean(voice.default),
    }))
    .filter((voice) => voice.voiceURI)
}

export function findStaffAssistantBrowserVoice<T extends { voiceURI?: string; name?: string }>(
  voices: T[],
  selected?: { voiceURI?: string; voiceName?: string } | null,
): T | undefined {
  if (!selected) return voices[0]
  return (
    voices.find((voice) => selected.voiceURI && voice.voiceURI === selected.voiceURI) ||
    voices.find((voice) => selected.voiceName && voice.name === selected.voiceName) ||
    voices[0]
  )
}
