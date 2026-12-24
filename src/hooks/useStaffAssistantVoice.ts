"use client"

import * as React from "react"
import { transcribeStaffAssistantChunk } from "@/lib/api/staff-assistant"
import { getCommState } from "@/lib/communicationStore"
import {
  canUseStaffAssistantMediaRecorder,
  canUseStaffAssistantSpeechSynthesis,
  cancelStaffAssistantSpeech,
  findStaffAssistantBrowserVoice,
  listStaffAssistantBrowserVoices,
  pickStaffAssistantRecorderMimeType,
  staffAssistantAudioFilename,
  staffAssistantMicBlockReason,
  staffAssistantMicBlockedMessage,
  type StaffAssistantMicOccupancy,
} from "@/lib/staff-assistant-voice"
import type { StaffAssistantVoiceSettings } from "@/lib/staff-assistant"
import { getYapLineState } from "@/lib/yapline-store"

type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

function readMicOccupancy(meetHoldsMic: boolean): StaffAssistantMicOccupancy {
  const yap = typeof window === "undefined" ? null : getYapLineState()
  const yaplineHoldsMic = Boolean(
    yap?.current && !yap.current.listenOnly && !yap.current.micMuted && yap.current.micReady,
  )
  const telnyxHoldsMic = Boolean(getCommState().activeCall)
  return { yaplineHoldsMic, meetHoldsMic, telnyxHoldsMic }
}

export function useStaffAssistantVoice(options?: {
  enabled?: boolean
  voice?: StaffAssistantVoiceSettings | null
  meetHoldsMic?: boolean
}) {
  const enabled = options?.enabled !== false
  const meetHoldsMic = Boolean(options?.meetHoldsMic)
  const [voices, setVoices] = React.useState<ReturnType<typeof listStaffAssistantBrowserVoices>>([])
  const [speaking, setSpeaking] = React.useState(false)
  const [listening, setListening] = React.useState(false)
  const [muted, setMuted] = React.useState(false)
  const [fallbackReason, setFallbackReason] = React.useState<string | null>(null)
  const recorderRef = React.useRef<MediaRecorder | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const chunksRef = React.useRef<Blob[]>([])
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null)

  const ttsAvailable = typeof window !== "undefined" && canUseStaffAssistantSpeechSynthesis(window.speechSynthesis)
  const sttAvailable =
    typeof window !== "undefined" &&
    (canUseStaffAssistantMediaRecorder(
      window.MediaRecorder,
      navigator.mediaDevices?.getUserMedia,
    ) ||
      Boolean(getSpeechRecognitionCtor()))

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return
    const load = () => setVoices(listStaffAssistantBrowserVoices(window.speechSynthesis.getVoices()))
    load()
    window.speechSynthesis.addEventListener("voiceschanged", load)
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load)
  }, [])

  const cancelSpeech = React.useCallback(() => {
    if (typeof window !== "undefined") cancelStaffAssistantSpeech(window.speechSynthesis)
    setSpeaking(false)
  }, [])

  const stopTracks = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const stopListening = React.useCallback(() => {
    try {
      recorderRef.current?.state === "recording" && recorderRef.current.stop()
    } catch {
      // Recorder may already be inactive.
    }
    try {
      recognitionRef.current?.abort()
    } catch {
      // Recognition may already be stopped.
    }
    recognitionRef.current = null
    stopTracks()
    setListening(false)
  }, [stopTracks])

  const previewVoice = React.useCallback(
    (text = "Hi, this is a preview of my voice.") => {
      if (!ttsAvailable || muted) {
        setFallbackReason(ttsAvailable ? null : "Voice preview is not available in this browser.")
        return
      }
      cancelSpeech()
      const utterance = new SpeechSynthesisUtterance(text)
      const chosen = findStaffAssistantBrowserVoice(window.speechSynthesis.getVoices(), options?.voice)
      if (chosen) utterance.voice = chosen
      utterance.rate = options?.voice?.rate ?? 1
      utterance.pitch = options?.voice?.pitch ?? 1
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => setSpeaking(false)
      setSpeaking(true)
      window.speechSynthesis.speak(utterance)
    },
    [cancelSpeech, muted, options?.voice, ttsAvailable],
  )

  const speak = React.useCallback(
    (text: string) => {
      if (!enabled || muted || !text.trim()) return
      previewVoice(text)
    },
    [enabled, muted, previewVoice],
  )

  const startPushToTalk = React.useCallback(async (): Promise<void> => {
    if (!enabled) return
    cancelSpeech()
    const blocked = staffAssistantMicBlockReason(readMicOccupancy(meetHoldsMic))
    if (blocked) {
      setFallbackReason(staffAssistantMicBlockedMessage(blocked))
      return
    }
    if (listening) return

    const mimeType = pickStaffAssistantRecorderMimeType(
      typeof MediaRecorder !== "undefined" ? MediaRecorder.isTypeSupported.bind(MediaRecorder) : undefined,
    )

    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== "undefined"
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
        chunksRef.current = []
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunksRef.current.push(event.data)
        }
        recorderRef.current = recorder
        recorder.start()
        setListening(true)
        setFallbackReason(null)
        return
      } catch {
        stopTracks()
      }
    }

    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setFallbackReason("Microphone or speech recognition is not available. Type your message instead.")
      return
    }
    const recognition = new Ctor()
    recognition.lang = options?.voice?.lang || "en-US"
    recognition.interimResults = false
    recognition.continuous = false
    recognitionRef.current = recognition
    recognition.start()
    setListening(true)
    setFallbackReason("Using browser speech recognition.")
  }, [cancelSpeech, enabled, listening, meetHoldsMic, options?.voice?.lang, stopTracks])

  const finishPushToTalk = React.useCallback(async (): Promise<string> => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      const recorder = recorderRef.current
      const transcript = await new Promise<string>((resolve) => {
        recorder.onstop = async () => {
          stopTracks()
          setListening(false)
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })
          chunksRef.current = []
          recorderRef.current = null
          if (!blob.size) {
            resolve("")
            return
          }
          try {
            const text = await transcribeStaffAssistantChunk(
              blob,
              staffAssistantAudioFilename(recorder.mimeType),
            )
            resolve(text)
          } catch {
            resolve("")
          }
        }
        try {
          recorder.stop()
        } catch {
          resolve("")
        }
      })
      if (transcript) return transcript
    }

    if (recognitionRef.current) {
      const recognition = recognitionRef.current
      const transcript = await new Promise<string>((resolve) => {
        recognition.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript || ""
          resolve(text.trim())
        }
        recognition.onerror = () => resolve("")
        recognition.onend = () => resolve("")
        try {
          recognition.stop()
        } catch {
          resolve("")
        }
      })
      recognitionRef.current = null
      setListening(false)
      return transcript
    }

    setListening(false)
    return ""
  }, [stopTracks])

  const setMutedAndCancel = React.useCallback(
    (next: boolean) => {
      setMuted(next)
      if (next) {
        cancelSpeech()
        stopListening()
      }
    },
    [cancelSpeech, stopListening],
  )

  React.useEffect(() => {
    return () => {
      cancelSpeech()
      stopListening()
    }
  }, [cancelSpeech, stopListening])

  return {
    voices,
    speaking,
    listening,
    muted,
    ttsAvailable,
    sttAvailable,
    fallbackReason,
    previewVoice,
    speak,
    cancelSpeech,
    startPushToTalk,
    finishPushToTalk,
    stopListening,
    setMuted: setMutedAndCancel,
  }
}
