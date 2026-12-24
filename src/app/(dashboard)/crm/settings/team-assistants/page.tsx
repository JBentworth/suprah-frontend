"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { goBackOr } from "@/lib/navigation"
import { ArrowLeft, Loader2, Lock } from "lucide-react"
import { CrmSettingsNav } from "@/components/crm/settings/CrmSettingsNav"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api-client"
import { TeamAssistantsAdmin } from "@/components/staff-assistant/TeamAssistantsAdmin"
import { useStaffAssistantCapability } from "@/hooks/useStaffAssistantCapability"

interface CrmUserData {
  _id: string
  fullName: string
  role: string
}

export default function TeamAssistantsSettingsPage() {
  const router = useRouter()
  const capability = useStaffAssistantCapability()
  const [user, setUser] = React.useState<CrmUserData | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  React.useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("crm_token")
      if (!token) {
        router.replace("/crm")
        return
      }
      try {
        const res = await apiClient.get("/api/crm/me", {
          headers: { Authorization: `Bearer ${token}` },
        })
        setUser(res.data?.data || res.data)
      } catch {
        localStorage.removeItem("crm_token")
        localStorage.removeItem("crm_user")
        router.replace("/crm")
      } finally {
        setIsLoading(false)
      }
    }
    void init()
  }, [router])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
      </div>
    )
  }

  if (!user) return null

  const isAdmin = user.role === "admin"

  return (
    <div className="w-full bg-background">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-10 space-y-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => goBackOr(router, "/crm/settings")}
            aria-label="Back"
            className="h-9 w-9 p-0 rounded-xl border border-border/40 hover:bg-muted/50 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">Team Assistants</h1>
            <p className="text-xs text-muted-foreground/70 mt-0.5 truncate">
              Org-owned staff assistant seats, memory, and offboarding
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] h-5 px-2 rounded-full capitalize font-semibold ml-auto hidden sm:inline-flex shrink-0">
            {user.role}
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <CrmSettingsNav role={user.role} />
          </div>
          <div className="lg:col-span-9">
            {isAdmin ? (
              <TeamAssistantsAdmin enabled={capability.enabled} />
            ) : (
              <div className="rounded-2xl border border-border/40 bg-card flex flex-col items-center justify-center py-20 px-6 text-center">
                <Lock className="h-6 w-6 text-muted-foreground/20 mb-3" />
                <p className="text-sm font-semibold text-muted-foreground/80">Restricted</p>
                <p className="text-xs text-muted-foreground/60 mt-1 max-w-xs">
                  Team Assistants is available to admins only.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
