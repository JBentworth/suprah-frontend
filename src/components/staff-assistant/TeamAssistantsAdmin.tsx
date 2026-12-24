"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  archiveAdminStaffAssistantSeat,
  cloneAdminStaffAssistantSeat,
  fetchAdminStaffAssistantSeat,
  fetchAdminStaffAssistantSeats,
  transferAdminStaffAssistantSeat,
} from "@/lib/api/staff-assistant"
import { apiClient } from "@/lib/api-client"
import {
  isConflictError,
  staffAssistantErrorMessage,
  type StaffAssistantAdminSeatDetail,
  type StaffAssistantSeat,
  type StaffAssistantSeatStatus,
} from "@/lib/staff-assistant"

type CrmUserOption = { _id: string; fullName: string; role?: string; department?: string }

const STATUS_FILTERS: Array<StaffAssistantSeatStatus | "all"> = ["all", "active", "archived", "playbook"]

export function TeamAssistantsAdmin({
  previewSeats,
  previewDetail,
  enabled = true,
}: {
  previewSeats?: StaffAssistantSeat[]
  previewDetail?: StaffAssistantAdminSeatDetail | null
  enabled?: boolean
}) {
  const preview = Boolean(previewSeats)
  const [status, setStatus] = React.useState<StaffAssistantSeatStatus | "all">("all")
  const [department, setDepartment] = React.useState("")
  const [seats, setSeats] = React.useState<StaffAssistantSeat[]>(previewSeats || [])
  const [selectedId, setSelectedId] = React.useState<string | null>(previewSeats?.[0]?.id || null)
  const [detail, setDetail] = React.useState<StaffAssistantAdminSeatDetail | null>(previewDetail || null)
  const [loading, setLoading] = React.useState(!preview)
  const [users, setUsers] = React.useState<CrmUserOption[]>([])
  const [targetUserId, setTargetUserId] = React.useState("")
  const [cloneName, setCloneName] = React.useState("")
  const [keepPlaybook, setKeepPlaybook] = React.useState(false)
  const [dialog, setDialog] = React.useState<"archive" | "transfer" | "clone-employee" | "clone-playbook" | null>(null)
  const [busy, setBusy] = React.useState(false)

  const loadSeats = React.useCallback(async () => {
    if (preview) {
      setSeats(
        (previewSeats || []).filter((seat) => {
          if (status !== "all" && seat.status !== status) return false
          if (department && seat.department !== department) return false
          return true
        }),
      )
      return
    }
    setLoading(true)
    try {
      const next = await fetchAdminStaffAssistantSeats({
        status: status === "all" ? undefined : status,
        department: department || undefined,
      })
      setSeats(next)
    } catch (error) {
      toast.error(staffAssistantErrorMessage(error, "Could not load team assistants"))
    } finally {
      setLoading(false)
    }
  }, [department, preview, previewSeats, status])

  React.useEffect(() => {
    void loadSeats()
  }, [loadSeats])

  React.useEffect(() => {
    if (preview) {
      const seat = (previewSeats || []).find((item) => item.id === selectedId) || previewSeats?.[0] || null
      if (!seat) {
        setDetail(null)
        return
      }
      if (previewDetail?.seat.id === seat.id) {
        setDetail(previewDetail)
        return
      }
      setDetail({ seat, memories: [], auditLog: [] })
      return
    }
    if (!selectedId) return
    fetchAdminStaffAssistantSeat(selectedId)
      .then(setDetail)
      .catch((error) => toast.error(staffAssistantErrorMessage(error, "Could not load that seat")))
  }, [preview, previewDetail, selectedId])

  React.useEffect(() => {
    if (preview) {
      setUsers([
        { _id: "user-sample-2", fullName: "Sample Hire", role: "employee", department: "Sales" },
      ])
      return
    }
    apiClient
      .get("/api/crm/users", { params: { limit: 200 } })
      .then((res) => {
        const list = res.data?.data?.users || res.data?.data || res.data?.users || []
        setUsers(Array.isArray(list) ? list : [])
      })
      .catch(() => setUsers([]))
  }, [preview])

  const selected = seats.find((seat) => seat.id === selectedId) || detail?.seat || null

  const runAction = async () => {
    if (!selected) return
    if (preview) {
      toast.success("Sample fixture only — no admin action was sent.")
      setDialog(null)
      return
    }
    setBusy(true)
    try {
      if (dialog === "archive") {
        await archiveAdminStaffAssistantSeat(selected.id)
        toast.success("Seat archived")
      } else if (dialog === "transfer") {
        if (!targetUserId) throw new Error("Choose a replacement hire")
        await transferAdminStaffAssistantSeat(selected.id, {
          targetCrmUserId: targetUserId,
          keepSourceAsPlaybook: keepPlaybook,
        })
        toast.success("Seat transferred")
      } else if (dialog === "clone-employee") {
        if (!targetUserId) throw new Error("Choose a new hire")
        await cloneAdminStaffAssistantSeat(selected.id, {
          targetCrmUserId: targetUserId,
          name: cloneName || undefined,
        })
        toast.success("Seat cloned to employee")
      } else if (dialog === "clone-playbook") {
        await cloneAdminStaffAssistantSeat(selected.id, {
          asPlaybook: true,
          name: cloneName || undefined,
        })
        toast.success("Role playbook created")
      }
      setDialog(null)
      await loadSeats()
      if (selectedId) setDetail(await fetchAdminStaffAssistantSeat(selectedId))
    } catch (error) {
      if (isConflictError(error)) {
        toast.error("That employee already has an assistant seat. Archive or transfer the existing seat first.")
      } else {
        toast.error(staffAssistantErrorMessage(error, "Could not complete that action"))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-team-assistants="" className="space-y-4">
      {!enabled && (
        <div className="rounded-2xl border border-border/40 bg-muted/20 px-4 py-3">
          <p className="text-sm font-semibold">Team Assistants preview is off</p>
          <p className="text-xs text-muted-foreground mt-1">
            STAFF_ASSISTANT_ENABLED is off, so Autrix stays in place. This screen stays available for admins as a labeled preview.
          </p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={status === item ? "default" : "outline"}
              onClick={() => setStatus(item)}
            >
              {item === "all" ? "All" : item}
            </Button>
          ))}
        </div>
        <Input
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          placeholder="Filter department"
          className="sm:ml-auto sm:max-w-48"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl border border-border/40 overflow-hidden">
          {loading ? (
            <div className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading seats
            </div>
          ) : seats.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">No assistant seats match this filter.</p>
          ) : (
            <ul className="divide-y divide-border/30">
              {seats.map((seat) => (
                <li key={seat.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(seat.id)}
                    className={`w-full text-left px-4 py-3 ${selectedId === seat.id ? "bg-emerald-500/10" : "hover:bg-muted/40"}`}
                  >
                    <p className="text-sm font-semibold truncate">{seat.ownerName || "Unassigned"} · {seat.name || "Assistant"}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {seat.ownerRole || "staff"} · {seat.department || "No department"} · {seat.memoryCount ?? 0} memories · {seat.status}
                    </p>
                    {seat.updatedAt && (
                      <p className="text-[10px] text-muted-foreground/70 mt-0.5">Updated {new Date(seat.updatedAt).toLocaleString()}</p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-border/40 p-4 space-y-4">
          {!selected ? (
            <p className="text-xs text-muted-foreground">Select a seat to inspect memories and the audit log.</p>
          ) : (
            <>
              <div>
                <p className="text-sm font-bold">{selected.name || "Assistant"}</p>
                <p className="text-xs text-muted-foreground">
                  {selected.ownerName || "Playbook"} · {selected.status}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setDialog("archive")}>Archive</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDialog("transfer")}>Transfer to employee</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDialog("clone-employee")}>Clone to employee</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDialog("clone-playbook")}>Clone to playbook</Button>
              </div>
              <div>
                <p className="text-xs font-semibold mb-2">Learned memories</p>
                <div className="space-y-2">
                  {(detail?.memories || []).length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No memories on this seat.</p>
                  ) : (
                    (detail?.memories || []).map((memory) => (
                      <div key={memory.id} className="rounded-xl border border-border/30 px-3 py-2">
                        <p className="text-xs font-semibold">
                          {memory.title} {memory.archived ? "(archived)" : ""}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{memory.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold mb-2">Audit log</p>
                <div className="space-y-1.5">
                  {(detail?.auditLog || []).length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No audit events yet.</p>
                  ) : (
                    (detail?.auditLog || []).map((entry) => (
                      <p key={entry.id} className="text-[11px] text-muted-foreground">
                        {entry.createdAt ? `${new Date(entry.createdAt).toLocaleString()} · ` : ""}
                        {entry.action}
                        {entry.actorName ? ` · ${entry.actorName}` : ""}
                        {entry.detail ? ` · ${entry.detail}` : ""}
                      </p>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <AlertDialog open={Boolean(dialog)} onOpenChange={(open) => !open && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {dialog === "archive" && "Archive this assistant seat?"}
              {dialog === "transfer" && "Transfer this assistant?"}
              {dialog === "clone-employee" && "Clone to a new hire?"}
              {dialog === "clone-playbook" && "Clone into a role playbook?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dialog === "transfer"
                ? "If the replacement already has a seat, the server returns a conflict and nothing is overwritten."
                : "This keeps org-owned memory. Nothing is hard-deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(dialog === "transfer" || dialog === "clone-employee") && (
            <div className="space-y-2">
              <Label>Employee</Label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
              >
                <option value="">Choose employee</option>
                {users.map((user) => (
                  <option key={user._id} value={user._id}>{user.fullName}</option>
                ))}
              </select>
            </div>
          )}
          {dialog === "transfer" && (
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={keepPlaybook} onChange={(e) => setKeepPlaybook(e.target.checked)} />
              Keep the source seat as a playbook
            </label>
          )}
          {(dialog === "clone-employee" || dialog === "clone-playbook") && (
            <div className="space-y-2">
              <Label>Optional name</Label>
              <Input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder="Playbook or assistant name" />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); void runAction() }} disabled={busy}>
              {busy ? "Working…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
