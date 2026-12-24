"use client"

import * as React from "react"
import { fetchStaffAssistantStatus } from "@/lib/api/staff-assistant"
import {
  DISABLED_STAFF_ASSISTANT_STATUS,
  isStaffAssistantActive,
  staffAssistantDisplayName,
  type StaffAssistantStatus,
} from "@/lib/staff-assistant"

const CACHE_TTL_MS = 30_000

let cachedStatus: StaffAssistantStatus | null = null
let cachedAt = 0
let inflight: Promise<StaffAssistantStatus> | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function resetStaffAssistantCapabilityCache() {
  cachedStatus = null
  cachedAt = 0
  inflight = null
}

export function peekStaffAssistantEnabled(): boolean {
  return Boolean(cachedStatus?.enabled && cachedStatus.eligible !== false)
}

export async function loadStaffAssistantCapability(force = false): Promise<StaffAssistantStatus> {
  const now = Date.now()
  if (!force && cachedStatus && now - cachedAt < CACHE_TTL_MS) return cachedStatus
  if (!force && inflight) return inflight
  inflight = fetchStaffAssistantStatus()
    .then((status) => {
      cachedStatus = status
      cachedAt = Date.now()
      emit()
      return status
    })
    .catch(() => {
      cachedStatus = DISABLED_STAFF_ASSISTANT_STATUS
      cachedAt = Date.now()
      emit()
      return DISABLED_STAFF_ASSISTANT_STATUS
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function useStaffAssistantCapability() {
  const [status, setStatus] = React.useState<StaffAssistantStatus>(
    cachedStatus || DISABLED_STAFF_ASSISTANT_STATUS,
  )
  const [loading, setLoading] = React.useState(!cachedStatus)

  React.useEffect(() => {
    const sync = () => {
      if (cachedStatus) setStatus(cachedStatus)
    }
    listeners.add(sync)
    let cancelled = false
    loadStaffAssistantCapability()
      .then((next) => {
        if (!cancelled) {
          setStatus(next)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus(DISABLED_STAFF_ASSISTANT_STATUS)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
      listeners.delete(sync)
    }
  }, [])

  const refresh = React.useCallback(async () => {
    setLoading(true)
    const next = await loadStaffAssistantCapability(true)
    setStatus(next)
    setLoading(false)
    return next
  }, [])

  const enabled = isStaffAssistantActive(status)

  return {
    status,
    loading,
    enabled,
    flags: status.flags,
    eligible: status.eligible,
    planAllowed: status.planAllowed,
    seat: status.seat,
    displayName: staffAssistantDisplayName(status),
    fullDisplayName: staffAssistantDisplayName(status, { fullAutrix: true }),
    refresh,
  }
}
