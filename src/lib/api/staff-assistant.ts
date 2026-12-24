import { apiClient } from "@/lib/api-client"
import {
  STAFF_ASSISTANT_BASE,
  buildStaffAssistantMemoryBody,
  buildStaffAssistantSeatPatch,
  capabilityFromStatusError,
  readStaffAssistantAdminSeatDetail,
  readStaffAssistantMemories,
  readStaffAssistantSeat,
  readStaffAssistantSeats,
  readStaffAssistantStatus,
  type StaffAssistantAdminSeatDetail,
  type StaffAssistantMemory,
  type StaffAssistantMemoryKind,
  type StaffAssistantSeat,
  type StaffAssistantSeatPatch,
  type StaffAssistantStatus,
} from "@/lib/staff-assistant"

function crmAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {}
  const token = localStorage.getItem("crm_token") || ""
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function fetchStaffAssistantStatus(): Promise<StaffAssistantStatus> {
  try {
    const res = await apiClient.get(`${STAFF_ASSISTANT_BASE}/status`, {
      headers: crmAuthHeaders(),
    })
    return readStaffAssistantStatus(res.data)
  } catch (error) {
    return capabilityFromStatusError(error)
  }
}

export async function fetchStaffAssistantMe(): Promise<StaffAssistantSeat | null> {
  const res = await apiClient.get(`${STAFF_ASSISTANT_BASE}/me`, {
    headers: crmAuthHeaders(),
  })
  return readStaffAssistantSeat(res.data?.data ?? res.data)
}

export async function patchStaffAssistantMe(patch: StaffAssistantSeatPatch): Promise<StaffAssistantSeat | null> {
  const res = await apiClient.patch(`${STAFF_ASSISTANT_BASE}/me`, buildStaffAssistantSeatPatch(patch), {
    headers: crmAuthHeaders(),
  })
  return readStaffAssistantSeat(res.data?.data ?? res.data)
}

export async function fetchStaffAssistantMemories(): Promise<StaffAssistantMemory[]> {
  const res = await apiClient.get(`${STAFF_ASSISTANT_BASE}/me/memories`, {
    headers: crmAuthHeaders(),
  })
  return readStaffAssistantMemories(res.data)
}

export async function createStaffAssistantMemory(input: {
  title?: string
  content: string
  kind?: StaffAssistantMemoryKind
}): Promise<StaffAssistantMemory[]> {
  const built = buildStaffAssistantMemoryBody(input)
  if (!built.ok) throw new Error(built.error)
  const res = await apiClient.post(`${STAFF_ASSISTANT_BASE}/me/memories`, built.body, {
    headers: crmAuthHeaders(),
  })
  const created = readStaffAssistantMemories(res.data)
  return created.length ? created : fetchStaffAssistantMemories()
}

export async function patchStaffAssistantMemory(
  memoryId: string,
  patch: { title?: string; content?: string; kind?: StaffAssistantMemoryKind; archived?: boolean },
): Promise<StaffAssistantMemory[]> {
  const res = await apiClient.patch(
    `${STAFF_ASSISTANT_BASE}/me/memories/${encodeURIComponent(memoryId)}`,
    patch,
    { headers: crmAuthHeaders() },
  )
  const updated = readStaffAssistantMemories(res.data)
  return updated.length ? updated : fetchStaffAssistantMemories()
}

export async function transcribeStaffAssistantChunk(audio: Blob, filename: string): Promise<string> {
  const form = new FormData()
  form.append("audio", audio, filename)
  const res = await apiClient.post(`${STAFF_ASSISTANT_BASE}/transcribe-chunk`, form, {
    headers: crmAuthHeaders(),
  })
  const data = res.data?.data ?? res.data ?? {}
  const text = typeof data.text === "string" ? data.text : typeof data.transcript === "string" ? data.transcript : ""
  return text.trim()
}

export async function fetchAdminStaffAssistantSeats(params?: {
  status?: string
  department?: string
}): Promise<StaffAssistantSeat[]> {
  const res = await apiClient.get(`${STAFF_ASSISTANT_BASE}/admin/seats`, {
    headers: crmAuthHeaders(),
    params,
  })
  return readStaffAssistantSeats(res.data)
}

export async function fetchAdminStaffAssistantSeat(seatId: string): Promise<StaffAssistantAdminSeatDetail | null> {
  const res = await apiClient.get(`${STAFF_ASSISTANT_BASE}/admin/seats/${encodeURIComponent(seatId)}`, {
    headers: crmAuthHeaders(),
  })
  return readStaffAssistantAdminSeatDetail(res.data)
}

export async function archiveAdminStaffAssistantSeat(seatId: string): Promise<void> {
  await apiClient.post(
    `${STAFF_ASSISTANT_BASE}/admin/seats/${encodeURIComponent(seatId)}/archive`,
    {},
    { headers: crmAuthHeaders() },
  )
}

export async function transferAdminStaffAssistantSeat(
  seatId: string,
  body: { targetCrmUserId: string; keepSourceAsPlaybook?: boolean },
): Promise<void> {
  await apiClient.post(
    `${STAFF_ASSISTANT_BASE}/admin/seats/${encodeURIComponent(seatId)}/transfer`,
    body,
    { headers: crmAuthHeaders() },
  )
}

export async function cloneAdminStaffAssistantSeat(
  seatId: string,
  body: { targetCrmUserId?: string; asPlaybook?: boolean; name?: string },
): Promise<void> {
  await apiClient.post(
    `${STAFF_ASSISTANT_BASE}/admin/seats/${encodeURIComponent(seatId)}/clone`,
    body,
    { headers: crmAuthHeaders() },
  )
}
