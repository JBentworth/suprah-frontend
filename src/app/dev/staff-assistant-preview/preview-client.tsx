"use client"

import * as React from "react"
import { MyAssistantSettingsCard } from "@/components/staff-assistant/MyAssistantSettingsCard"
import { TeamAssistantsAdmin } from "@/components/staff-assistant/TeamAssistantsAdmin"
import { SupraLeoAvatar } from "@/components/supra-leo-ai/SupraLeoAvatar"
import type {
  StaffAssistantAdminSeatDetail,
  StaffAssistantMemory,
  StaffAssistantSeat,
} from "@/lib/staff-assistant"

const SAMPLE_SEAT: StaffAssistantSeat = {
  id: "seat-sample-1",
  name: "Riley",
  voice: { provider: "browser", voiceName: "Sample Voice", lang: "en-US", rate: 1, pitch: 1 },
  style: "warm",
  interactionMode: "push_to_talk",
  handoffDefaults: { partialDayRule: "hours_only" },
  status: "active",
  ownerName: "Sample Employee",
  ownerRole: "employee",
  department: "Sales",
  memoryCount: 2,
  updatedAt: "2026-12-20T16:00:00.000Z",
}

const SAMPLE_MEMORIES: StaffAssistantMemory[] = [
  {
    id: "mem-sample-1",
    title: "Morning lot walk",
    content: "Check overnight trade-ins before the 9am sales huddle.",
    kind: "process",
    archived: false,
  },
  {
    id: "mem-sample-2",
    title: "Archived desk note",
    content: "Old Saturday coverage note kept for audit.",
    kind: "note",
    archived: true,
  },
]

const SAMPLE_SEATS: StaffAssistantSeat[] = [
  SAMPLE_SEAT,
  {
    ...SAMPLE_SEAT,
    id: "seat-sample-2",
    name: "Desk Playbook",
    status: "playbook",
    ownerName: "Sales desk",
    ownerRole: "playbook",
    memoryCount: 4,
  },
  {
    ...SAMPLE_SEAT,
    id: "seat-sample-3",
    name: "Jordan",
    status: "archived",
    ownerName: "Sample Former Hire",
    memoryCount: 1,
  },
]

const SAMPLE_DETAIL: StaffAssistantAdminSeatDetail = {
  seat: SAMPLE_SEAT,
  memories: SAMPLE_MEMORIES,
  auditLog: [
    {
      id: "audit-sample-1",
      action: "memory.created",
      actorName: "Sample Employee",
      detail: "Added morning lot walk",
      createdAt: "2026-12-20T16:00:00.000Z",
    },
  ],
}

export function StaffAssistantPreviewClient() {
  return (
    <div className="min-h-screen bg-background px-3 py-6 sm:px-6 space-y-8">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
        <p className="text-sm font-semibold">Sample fixture data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Local preview only. Names and notes are fictional. No customer PII.
        </p>
      </div>

      <section className="space-y-3">
        <h1 className="text-lg font-bold">My Assistant settings card</h1>
        <MyAssistantSettingsCard previewSeat={SAMPLE_SEAT} previewMemories={SAMPLE_MEMORIES.filter((item) => !item.archived)} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Personalized panel header</h2>
        <div
          data-staff-assistant-panel-preview=""
          className="w-[min(400px,calc(100vw-20px))] rounded-2xl border border-emerald-500/20 bg-card p-4"
          style={{ marginBottom: "var(--supra-leo-bottom, 6.5rem)" }}
        >
          <div className="flex items-center gap-3">
            <SupraLeoAvatar state="idle" size={44} animate />
            <div className="min-w-0">
              <p className="text-sm font-extrabold uppercase tracking-wide text-emerald-600">Riley</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Your staff assistant</p>
              <a href="/profile?tab=settings" className="text-[11px] underline">My Assistant</a>
            </div>
          </div>
          <p className="mt-4 text-sm">Hi, I&apos;m Riley.</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Admin Team Assistants</h2>
        <TeamAssistantsAdmin previewSeats={SAMPLE_SEATS} previewDetail={SAMPLE_DETAIL} enabled />
      </section>
    </div>
  )
}
