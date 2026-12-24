import {
  dashboardReminderPaths,
  readHttpStatus,
  shouldFallbackReminders,
} from "@/lib/staff-assistant"

export async function fetchDashboardReminders<T = unknown>(
  module: string,
  getter: (path: string) => Promise<{ data?: { data?: T } | T }>,
): Promise<T | null> {
  const paths = dashboardReminderPaths(module)
  try {
    const res = await getter(paths.primary)
    return ((res.data as { data?: T } | undefined)?.data ?? (res.data as T) ?? null) as T | null
  } catch (error) {
    if (!shouldFallbackReminders(readHttpStatus(error))) throw error
    const res = await getter(paths.fallback)
    return ((res.data as { data?: T } | undefined)?.data ?? (res.data as T) ?? null) as T | null
  }
}
