/**
 * Pure staff-assistant types, parsers, and payload builders.
 * HTTP lives in `src/lib/api/staff-assistant.ts`. These helpers stay
 * dependency-free so unit tests can load them without the API client.
 */

export const STAFF_ASSISTANT_BASE = "/api/crm/staff-assistant"
export const AUTRIX_CHAT_BASE = "/api/supraleo"
export const DASHBOARD_REMINDERS_BASE = "/api/crm/dashboard/reminders"
export const AUTRIX_REMINDERS_BASE = "/api/supraleo/reminders"

export const STAFF_ASSISTANT_STYLES = ["concise", "warm", "direct"] as const
export const STAFF_ASSISTANT_INTERACTION_MODES = [
  "push_to_talk",
  "hands_free_opt_in",
  "text_only",
] as const
export const STAFF_ASSISTANT_PARTIAL_DAY_RULES = ["hours_only", "full_day"] as const
export const STAFF_ASSISTANT_SEAT_STATUSES = ["active", "archived", "playbook"] as const
export const STAFF_ASSISTANT_MEMORY_KINDS = ["process", "workflow", "note"] as const

export type StaffAssistantStyle = (typeof STAFF_ASSISTANT_STYLES)[number]
export type StaffAssistantInteractionMode = (typeof STAFF_ASSISTANT_INTERACTION_MODES)[number]
export type StaffAssistantPartialDayRule = (typeof STAFF_ASSISTANT_PARTIAL_DAY_RULES)[number]
export type StaffAssistantSeatStatus = (typeof STAFF_ASSISTANT_SEAT_STATUSES)[number]
export type StaffAssistantMemoryKind = (typeof STAFF_ASSISTANT_MEMORY_KINDS)[number]

export interface StaffAssistantVoiceSettings {
  provider: "browser"
  voiceURI?: string
  voiceName?: string
  lang?: string
  rate: number
  pitch: number
}

export interface StaffAssistantHandoffDefaults {
  defaultCoverageUserId?: string
  partialDayRule: StaffAssistantPartialDayRule
}

export interface StaffAssistantSeat {
  id: string
  name: string
  voice: StaffAssistantVoiceSettings
  style: StaffAssistantStyle
  interactionMode: StaffAssistantInteractionMode
  handoffDefaults: StaffAssistantHandoffDefaults
  status: StaffAssistantSeatStatus
  ownerCrmUserId?: string
  ownerName?: string
  ownerRole?: string
  department?: string
  memoryCount?: number
  updatedAt?: string
}

export interface StaffAssistantFlags {
  staffAssistant: boolean
  voice: boolean
  tools: boolean
  handoff: boolean
}

export interface StaffAssistantStatus {
  enabled: boolean
  flags: StaffAssistantFlags
  planAllowed: boolean
  eligible: boolean
  sttEngine: string
  ttsEngine: string
  seat: StaffAssistantSeat | null
}

export interface StaffAssistantMemory {
  id: string
  title: string
  content: string
  kind: StaffAssistantMemoryKind
  archived: boolean
  updatedAt?: string
  createdAt?: string
}

export interface StaffAssistantAuditEntry {
  id: string
  action: string
  actorName?: string
  detail?: string
  createdAt?: string
}

export interface StaffAssistantAdminSeatDetail {
  seat: StaffAssistantSeat
  memories: StaffAssistantMemory[]
  auditLog: StaffAssistantAuditEntry[]
}

export interface StaffAssistantSeatPatch {
  name?: string
  voice?: Partial<StaffAssistantVoiceSettings>
  style?: StaffAssistantStyle
  interactionMode?: StaffAssistantInteractionMode
  handoffDefaults?: Partial<StaffAssistantHandoffDefaults>
}

export const DEFAULT_STAFF_ASSISTANT_VOICE: StaffAssistantVoiceSettings = {
  provider: "browser",
  rate: 1,
  pitch: 1,
}

export const DEFAULT_STAFF_ASSISTANT_HANDOFF: StaffAssistantHandoffDefaults = {
  partialDayRule: "hours_only",
}

export const DISABLED_STAFF_ASSISTANT_STATUS: StaffAssistantStatus = {
  enabled: false,
  flags: { staffAssistant: false, voice: false, tools: false, handoff: false },
  planAllowed: false,
  eligible: false,
  sttEngine: "",
  ttsEngine: "",
  seat: null,
}

export const AUTRIX_DISPLAY_NAME = "Autrix"
export const AUTRIX_FULL_NAME = "Suprah Autrix AI"
export const STAFF_ASSISTANT_FALLBACK_NAME = "My Assistant"

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function unwrapApiData(payload: unknown): unknown {
  const root = asRecord(payload)
  if (!root) return payload
  if ("data" in root) return root.data
  return payload
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function readBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback
}

function readNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value)
}

export function readStaffAssistantVoice(raw: unknown): StaffAssistantVoiceSettings {
  const data = asRecord(raw) || {}
  return {
    provider: "browser",
    voiceURI: readString(data.voiceURI) || undefined,
    voiceName: readString(data.voiceName) || undefined,
    lang: readString(data.lang) || undefined,
    rate: clamp(readNumber(data.rate, 1), 0.5, 2),
    pitch: clamp(readNumber(data.pitch, 1), 0, 2),
  }
}

export function readStaffAssistantHandoff(raw: unknown): StaffAssistantHandoffDefaults {
  const data = asRecord(raw) || {}
  const rule = data.partialDayRule
  return {
    defaultCoverageUserId: readString(data.defaultCoverageUserId) || undefined,
    partialDayRule: includes(STAFF_ASSISTANT_PARTIAL_DAY_RULES, rule) ? rule : "hours_only",
  }
}

export function readStaffAssistantSeat(raw: unknown): StaffAssistantSeat | null {
  const data = asRecord(raw)
  if (!data) return null
  const nested = asRecord(data.seat)
  const source = nested || data
  const id = readString(source.id) || readString(source._id) || readString(source.seatId)
  const name = readString(source.name) || readString(source.assistantName)
  if (!id && !name && !source.voice && !source.style) return null
  const statusRaw = source.status
  return {
    id: id || "me",
    name,
    voice: readStaffAssistantVoice(source.voice),
    style: includes(STAFF_ASSISTANT_STYLES, source.style) ? source.style : "warm",
    interactionMode: includes(STAFF_ASSISTANT_INTERACTION_MODES, source.interactionMode)
      ? source.interactionMode
      : "push_to_talk",
    handoffDefaults: readStaffAssistantHandoff(source.handoffDefaults),
    status: includes(STAFF_ASSISTANT_SEAT_STATUSES, statusRaw) ? statusRaw : "active",
    ownerCrmUserId: readString(source.ownerCrmUserId) || readString(source.crmUserId) || undefined,
    ownerName: readString(source.ownerName) || readString(source.fullName) || undefined,
    ownerRole: readString(source.ownerRole) || readString(source.role) || undefined,
    department: readString(source.department) || undefined,
    memoryCount: Number.isFinite(Number(source.memoryCount)) ? Number(source.memoryCount) : undefined,
    updatedAt: readString(source.updatedAt) || undefined,
  }
}

export function readStaffAssistantStatus(payload: unknown): StaffAssistantStatus {
  const data = asRecord(unwrapApiData(payload)) || asRecord(payload) || {}
  const flagsRaw = asRecord(data.flags) || {}
  const enabled = readBoolean(data.enabled, readBoolean(flagsRaw.staffAssistant, false))
  return {
    enabled,
    flags: {
      staffAssistant: readBoolean(flagsRaw.staffAssistant, enabled),
      voice: readBoolean(flagsRaw.voice, false),
      tools: readBoolean(flagsRaw.tools, false),
      handoff: readBoolean(flagsRaw.handoff, false),
    },
    planAllowed: readBoolean(data.planAllowed, enabled),
    eligible: readBoolean(data.eligible, enabled),
    sttEngine: readString(data.sttEngine),
    ttsEngine: readString(data.ttsEngine),
    seat: readStaffAssistantSeat(data.seat) || readStaffAssistantSeat(data),
  }
}

export function capabilityFromStatusError(_error?: unknown): StaffAssistantStatus {
  return { ...DISABLED_STAFF_ASSISTANT_STATUS, flags: { ...DISABLED_STAFF_ASSISTANT_STATUS.flags } }
}

export function isStaffAssistantActive(status: StaffAssistantStatus | null | undefined): boolean {
  return Boolean(status?.enabled && status.eligible !== false)
}

export function staffAssistantDisplayName(
  status: StaffAssistantStatus | null | undefined,
  options?: { fullAutrix?: boolean },
): string {
  if (isStaffAssistantActive(status)) {
    const custom = status?.seat?.name?.trim()
    return custom || STAFF_ASSISTANT_FALLBACK_NAME
  }
  return options?.fullAutrix ? AUTRIX_FULL_NAME : AUTRIX_DISPLAY_NAME
}

export function staffAssistantChatBase(enabled: boolean): string {
  return enabled ? STAFF_ASSISTANT_BASE : AUTRIX_CHAT_BASE
}

export function staffAssistantChatPath(enabled: boolean): string {
  return `${staffAssistantChatBase(enabled)}/chat`
}

export function staffAssistantHistoryPath(enabled: boolean): string {
  return `${staffAssistantChatBase(enabled)}/chat/history`
}

export function dashboardReminderPaths(module: string): { primary: string; fallback: string } {
  const safe = encodeURIComponent(module)
  return {
    primary: `${DASHBOARD_REMINDERS_BASE}/${safe}`,
    fallback: `${AUTRIX_REMINDERS_BASE}/${safe}`,
  }
}

export function shouldFallbackReminders(status?: number): boolean {
  return status === 404 || status === 501 || status === 503
}

export function readStaffAssistantMemory(raw: unknown): StaffAssistantMemory | null {
  const data = asRecord(raw)
  if (!data) return null
  const id = readString(data.id) || readString(data._id) || readString(data.memoryId)
  const content = readString(data.content) || readString(data.text) || readString(data.body)
  const title = readString(data.title) || readString(data.name)
  if (!id && !content && !title) return null
  const kind = data.kind
  const archived =
    data.archived === true ||
    data.status === "archived" ||
    Boolean(data.archivedAt)
  return {
    id: id || `mem-${title || content.slice(0, 12)}`,
    title: title || "Untitled",
    content,
    kind: includes(STAFF_ASSISTANT_MEMORY_KINDS, kind) ? kind : "note",
    archived,
    updatedAt: readString(data.updatedAt) || undefined,
    createdAt: readString(data.createdAt) || undefined,
  }
}

export function readStaffAssistantMemories(payload: unknown): StaffAssistantMemory[] {
  const data = unwrapApiData(payload)
  const list = Array.isArray(data)
    ? data
    : Array.isArray(asRecord(data)?.memories)
      ? (asRecord(data)?.memories as unknown[])
      : Array.isArray(asRecord(data)?.items)
        ? (asRecord(data)?.items as unknown[])
        : []
  return list.map(readStaffAssistantMemory).filter((item): item is StaffAssistantMemory => Boolean(item))
}

export function readStaffAssistantSeats(payload: unknown): StaffAssistantSeat[] {
  const data = unwrapApiData(payload)
  const list = Array.isArray(data)
    ? data
    : Array.isArray(asRecord(data)?.seats)
      ? (asRecord(data)?.seats as unknown[])
      : Array.isArray(asRecord(data)?.items)
        ? (asRecord(data)?.items as unknown[])
        : []
  return list.map(readStaffAssistantSeat).filter((item): item is StaffAssistantSeat => Boolean(item))
}

export function readStaffAssistantAuditLog(payload: unknown): StaffAssistantAuditEntry[] {
  const data = unwrapApiData(payload)
  const source = asRecord(data)
  const list = Array.isArray(data)
    ? data
    : Array.isArray(source?.auditLog)
      ? (source?.auditLog as unknown[])
      : Array.isArray(source?.audit)
        ? (source?.audit as unknown[])
        : []
  const entries: StaffAssistantAuditEntry[] = []
  list.forEach((raw, index) => {
    const item = asRecord(raw)
    if (!item) return
    entries.push({
      id: readString(item.id) || readString(item._id) || `audit-${index}`,
      action: readString(item.action) || readString(item.type) || "update",
      actorName: readString(item.actorName) || readString(item.actor) || undefined,
      detail: readString(item.detail) || readString(item.message) || undefined,
      createdAt: readString(item.createdAt) || readString(item.at) || undefined,
    })
  })
  return entries
}

export function readStaffAssistantAdminSeatDetail(payload: unknown): StaffAssistantAdminSeatDetail | null {
  const data = asRecord(unwrapApiData(payload)) || asRecord(payload)
  if (!data) return null
  const seat = readStaffAssistantSeat(data.seat) || readStaffAssistantSeat(data)
  if (!seat) return null
  return {
    seat,
    memories: readStaffAssistantMemories(data.memories ?? data),
    auditLog: readStaffAssistantAuditLog(data.auditLog ?? data.audit ?? []),
  }
}

export function buildStaffAssistantSeatPatch(input: StaffAssistantSeatPatch): StaffAssistantSeatPatch {
  const patch: StaffAssistantSeatPatch = {}
  if (typeof input.name === "string") patch.name = input.name.trim()
  if (input.voice) {
    patch.voice = {
      provider: "browser",
      ...input.voice,
      rate: input.voice.rate == null ? undefined : clamp(Number(input.voice.rate), 0.5, 2),
      pitch: input.voice.pitch == null ? undefined : clamp(Number(input.voice.pitch), 0, 2),
    }
  }
  if (input.style && includes(STAFF_ASSISTANT_STYLES, input.style)) patch.style = input.style
  if (input.interactionMode && includes(STAFF_ASSISTANT_INTERACTION_MODES, input.interactionMode)) {
    patch.interactionMode = input.interactionMode
  }
  if (input.handoffDefaults) {
    patch.handoffDefaults = {
      ...input.handoffDefaults,
      partialDayRule:
        input.handoffDefaults.partialDayRule &&
        includes(STAFF_ASSISTANT_PARTIAL_DAY_RULES, input.handoffDefaults.partialDayRule)
          ? input.handoffDefaults.partialDayRule
          : "hours_only",
    }
  }
  return patch
}

export function buildStaffAssistantMemoryBody(input: {
  title?: string
  content: string
  kind?: StaffAssistantMemoryKind
}): { ok: true; body: { title: string; content: string; kind: StaffAssistantMemoryKind } } | { ok: false; error: string } {
  const content = input.content.trim()
  const title = (input.title || "").trim() || content.slice(0, 48) || "Note"
  if (!content) return { ok: false, error: "Add a short note, process, or workflow." }
  const kind = input.kind && includes(STAFF_ASSISTANT_MEMORY_KINDS, input.kind) ? input.kind : "note"
  return { ok: true, body: { title, content, kind } }
}

export function buildStaffAssistantChatBody(message: string, module: string, stream = true) {
  return { message: message.trim(), module, stream }
}

export function readHttpStatus(error: unknown): number | undefined {
  const status = (error as { response?: { status?: number }; status?: number })?.response?.status
    ?? (error as { status?: number })?.status
  return typeof status === "number" ? status : undefined
}

export function isConflictError(error: unknown): boolean {
  return readHttpStatus(error) === 409
}

export function staffAssistantErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data
  if (typeof data?.message === "string" && data.message.trim()) return data.message.trim()
  if (error instanceof Error && error.message.trim()) return error.message.trim()
  return fallback
}
