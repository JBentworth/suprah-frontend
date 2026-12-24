"use client"

import * as React from "react"
import { Mic, Square, VolumeX } from "lucide-react"
import { useStaffAssistantVoice } from "@/hooks/useStaffAssistantVoice"
import { useMeetSessionOptional } from "@/components/suprah-meet/MeetSessionProvider"
import type { StaffAssistantSeat } from "@/lib/staff-assistant"

export function StaffAssistantVoiceBar({
  enabled,
  voiceEnabled,
  seat,
  onTranscript,
}: {
  enabled: boolean
  voiceEnabled: boolean
  seat: StaffAssistantSeat | null
  onTranscript?: (text: string) => void
}) {
  const meet = useMeetSessionOptional()
  const voice = useStaffAssistantVoice({
    enabled: enabled && voiceEnabled && seat?.interactionMode !== "text_only",
    voice: seat?.voice,
    meetHoldsMic: Boolean(meet?.activeCode),
  })

  if (!enabled) return null

  const showMic = voiceEnabled && seat?.interactionMode !== "text_only"

  const handleMic = async () => {
    voice.cancelSpeech()
    if (voice.listening) {
      const text = await voice.finishPushToTalk()
      if (text) onTranscript?.(text)
      return
    }
    await voice.startPushToTalk()
  }

  return (
    <div className="flex items-center gap-1">
      {showMic && (
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600"
          title={voice.listening ? "Stop listening" : "Push to talk"}
          aria-label={voice.listening ? "Stop listening" : "Push to talk"}
          onClick={() => void handleMic()}
        >
          {voice.listening ? <Square size={12} /> : <Mic size={12} />}
        </button>
      )}
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600"
        title={voice.muted ? "Unmute speech" : "Mute or stop speech"}
        aria-label={voice.muted ? "Unmute speech" : "Mute or stop speech"}
        onClick={() => {
          voice.cancelSpeech()
          voice.setMuted(!voice.muted)
        }}
      >
        {voice.muted ? <VolumeX size={12} /> : <Square size={12} />}
      </button>
    </div>
  )
}
