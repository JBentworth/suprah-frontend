"use client"

import * as React from "react"
import { Archive, Loader2, Pencil, Plus, Volume2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useStaffAssistantCapability } from "@/hooks/useStaffAssistantCapability"
import { useStaffAssistantVoice } from "@/hooks/useStaffAssistantVoice"
import {
  createStaffAssistantMemory,
  fetchStaffAssistantMe,
  fetchStaffAssistantMemories,
  patchStaffAssistantMe,
  patchStaffAssistantMemory,
} from "@/lib/api/staff-assistant"
import {
  DEFAULT_STAFF_ASSISTANT_HANDOFF,
  DEFAULT_STAFF_ASSISTANT_VOICE,
  STAFF_ASSISTANT_INTERACTION_MODES,
  STAFF_ASSISTANT_MEMORY_KINDS,
  STAFF_ASSISTANT_PARTIAL_DAY_RULES,
  STAFF_ASSISTANT_STYLES,
  staffAssistantErrorMessage,
  type StaffAssistantInteractionMode,
  type StaffAssistantMemory,
  type StaffAssistantMemoryKind,
  type StaffAssistantPartialDayRule,
  type StaffAssistantSeat,
  type StaffAssistantStyle,
} from "@/lib/staff-assistant"

const STYLE_LABELS: Record<StaffAssistantStyle, string> = {
  concise: "Concise",
  warm: "Warm",
  direct: "Direct",
}

const MODE_LABELS: Record<StaffAssistantInteractionMode, string> = {
  push_to_talk: "Push to talk",
  hands_free_opt_in: "Hands-free (opt in)",
  text_only: "Text only",
}

const KIND_LABELS: Record<StaffAssistantMemoryKind, string> = {
  process: "Process",
  workflow: "Workflow",
  note: "Note",
}

export function MyAssistantSettingsCard({
  previewSeat,
  previewMemories,
}: {
  previewSeat?: StaffAssistantSeat | null
  previewMemories?: StaffAssistantMemory[]
}) {
  const preview = Boolean(previewSeat)
  const capability = useStaffAssistantCapability()
  const [seat, setSeat] = React.useState<StaffAssistantSeat | null>(previewSeat || capability.seat)
  const [memories, setMemories] = React.useState<StaffAssistantMemory[]>(previewMemories || [])
  const [saving, setSaving] = React.useState(false)
  const [loading, setLoading] = React.useState(!preview)
  const [draftTitle, setDraftTitle] = React.useState("")
  const [draftContent, setDraftContent] = React.useState("")
  const [draftKind, setDraftKind] = React.useState<StaffAssistantMemoryKind>("note")
  const [editingId, setEditingId] = React.useState<string | null>(null)

  const voice = useStaffAssistantVoice({
    enabled: preview || capability.enabled,
    voice: seat?.voice || DEFAULT_STAFF_ASSISTANT_VOICE,
  })

  const visible = preview || (capability.enabled && capability.eligible)

  React.useEffect(() => {
    if (preview) {
      setSeat(previewSeat || null)
      setMemories(previewMemories || [])
      setLoading(false)
      return
    }
    if (!capability.enabled || !capability.eligible) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    Promise.all([fetchStaffAssistantMe().catch(() => capability.seat), fetchStaffAssistantMemories().catch(() => [])])
      .then(([nextSeat, nextMemories]) => {
        if (cancelled) return
        setSeat(nextSeat || capability.seat)
        setMemories(nextMemories)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [capability.enabled, capability.eligible, capability.seat, preview, previewMemories, previewSeat])

  if (!visible) return null

  const current = seat || {
    id: "me",
    name: "",
    voice: DEFAULT_STAFF_ASSISTANT_VOICE,
    style: "warm" as const,
    interactionMode: "push_to_talk" as const,
    handoffDefaults: DEFAULT_STAFF_ASSISTANT_HANDOFF,
    status: "active" as const,
  }

  const updateSeat = (patch: Partial<StaffAssistantSeat>) => {
    setSeat({ ...current, ...patch })
  }

  const save = async () => {
    if (preview) {
      toast.success("Sample fixture only — nothing was saved.")
      return
    }
    setSaving(true)
    try {
      const saved = await patchStaffAssistantMe({
        name: current.name,
        voice: current.voice,
        style: current.style,
        interactionMode: current.interactionMode,
        handoffDefaults: current.handoffDefaults,
      })
      if (saved) setSeat(saved)
      await capability.refresh()
      toast.success("Assistant settings saved")
    } catch (error) {
      toast.error(staffAssistantErrorMessage(error, "Could not save assistant settings"))
    } finally {
      setSaving(false)
    }
  }

  const saveMemory = async () => {
    if (preview) {
      toast.success("Sample fixture only — nothing was saved.")
      return
    }
    try {
      if (editingId) {
        const next = await patchStaffAssistantMemory(editingId, {
          title: draftTitle,
          content: draftContent,
          kind: draftKind,
        })
        setMemories(next)
      } else {
        const next = await createStaffAssistantMemory({
          title: draftTitle,
          content: draftContent,
          kind: draftKind,
        })
        setMemories(next)
      }
      setDraftTitle("")
      setDraftContent("")
      setDraftKind("note")
      setEditingId(null)
    } catch (error) {
      toast.error(staffAssistantErrorMessage(error, "Could not save that memory"))
    }
  }

  const archiveMemory = async (memoryId: string) => {
    if (preview) {
      setMemories((prev) => prev.map((item) => (item.id === memoryId ? { ...item, archived: true } : item)))
      return
    }
    try {
      const next = await patchStaffAssistantMemory(memoryId, { archived: true })
      setMemories(next)
    } catch (error) {
      toast.error(staffAssistantErrorMessage(error, "Could not archive that memory"))
    }
  }

  const activeMemories = memories.filter((item) => !item.archived)

  return (
    <section
      data-staff-assistant-settings=""
      className="rounded-2xl border border-border/40 bg-card overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-border/30">
        <div className="h-8 w-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
          <Volume2 className="h-4 w-4 text-emerald-500" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold truncate">My Assistant</p>
          <p className="text-[11px] text-muted-foreground/70 mt-0.5">
            Name, voice, and what your assistant remembers. Separate from the customer AI Agent.
          </p>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-5">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading assistant settings
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="staff-assistant-name">Assistant name</Label>
              <Input
                id="staff-assistant-name"
                value={current.name}
                onChange={(e) => updateSeat({ name: e.target.value })}
                placeholder="e.g. Riley"
                maxLength={40}
              />
            </div>

            <div className="space-y-2">
              <Label>Browser voice</Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  value={current.voice.voiceURI || ""}
                  onValueChange={(voiceURI) => {
                    const chosen = voice.voices.find((item) => item.voiceURI === voiceURI)
                    updateSeat({
                      voice: {
                        ...current.voice,
                        provider: "browser",
                        voiceURI,
                        voiceName: chosen?.name,
                        lang: chosen?.lang,
                      },
                    })
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={voice.voices.length ? "Choose a voice" : "No browser voices found"} />
                  </SelectTrigger>
                  <SelectContent>
                    {voice.voices.map((item) => (
                      <SelectItem key={item.voiceURI} value={item.voiceURI}>
                        {item.name} {item.lang ? `(${item.lang})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" onClick={() => voice.previewVoice(`Hi, I'm ${current.name || "your assistant"}.`)}>
                  Preview voice
                </Button>
              </div>
              {voice.fallbackReason && (
                <p className="text-[11px] text-muted-foreground">{voice.fallbackReason}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Speaking rate ({current.voice.rate.toFixed(1)})</Label>
                <Slider
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={[current.voice.rate]}
                  onValueChange={([rate]) => updateSeat({ voice: { ...current.voice, rate } })}
                />
              </div>
              <div className="space-y-2">
                <Label>Pitch ({current.voice.pitch.toFixed(1)})</Label>
                <Slider
                  min={0}
                  max={2}
                  step={0.1}
                  value={[current.voice.pitch]}
                  onValueChange={([pitch]) => updateSeat({ voice: { ...current.voice, pitch } })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Style</Label>
                <Select value={current.style} onValueChange={(style) => updateSeat({ style: style as StaffAssistantStyle })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAFF_ASSISTANT_STYLES.map((style) => (
                      <SelectItem key={style} value={style}>{STYLE_LABELS[style]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Interaction mode</Label>
                <Select
                  value={current.interactionMode}
                  onValueChange={(interactionMode) =>
                    updateSeat({ interactionMode: interactionMode as StaffAssistantInteractionMode })
                  }
                >
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAFF_ASSISTANT_INTERACTION_MODES.map((mode) => (
                      <SelectItem key={mode} value={mode}>{MODE_LABELS[mode]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Partial-day time off handoff</Label>
              <Select
                value={current.handoffDefaults.partialDayRule}
                onValueChange={(partialDayRule) =>
                  updateSeat({
                    handoffDefaults: {
                      ...current.handoffDefaults,
                      partialDayRule: partialDayRule as StaffAssistantPartialDayRule,
                    },
                  })
                }
              >
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAFF_ASSISTANT_PARTIAL_DAY_RULES.map((rule) => (
                    <SelectItem key={rule} value={rule}>
                      {rule === "hours_only" ? "Hours only (morning/afternoon PTO)" : "Full day"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Default is hours only, so a morning or afternoon off covers those hours.
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2.5">
              <p className="text-xs font-semibold">Customer texts and DealersCloud writes always ask first</p>
              <p className="text-[11px] text-muted-foreground mt-1">
                Your assistant can draft and remind. Sending a customer text or writing to DealersCloud still needs your confirmation.
              </p>
            </div>

            <div className="flex justify-end">
              <Button type="button" onClick={save} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Save assistant
              </Button>
            </div>

            <div className="space-y-3 border-t border-border/30 pt-4">
              <div>
                <p className="text-sm font-semibold">What your assistant remembers</p>
                <p className="text-[11px] text-muted-foreground">
                  Add, edit, or archive processes, workflows, and notes. Archived items stay on the org record.
                </p>
              </div>
              <div className="space-y-2">
                <Input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Title"
                />
                <Textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="What should your assistant remember?"
                  rows={3}
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <Select value={draftKind} onValueChange={(kind) => setDraftKind(kind as StaffAssistantMemoryKind)}>
                    <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STAFF_ASSISTANT_MEMORY_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>{KIND_LABELS[kind]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" onClick={saveMemory} disabled={!draftContent.trim()}>
                    {editingId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {editingId ? "Save edit" : "Add"}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                {activeMemories.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No saved processes yet.</p>
                ) : (
                  activeMemories.map((memory) => (
                    <div key={memory.id} className="rounded-xl border border-border/40 px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{memory.title}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{memory.content}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingId(memory.id)
                              setDraftTitle(memory.title)
                              setDraftContent(memory.content)
                              setDraftKind(memory.kind)
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => archiveMemory(memory.id)}>
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
