import { notFound } from "next/navigation"
import { StaffAssistantPreviewClient } from "./preview-client"

export default function StaffAssistantPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound()
  return <StaffAssistantPreviewClient />
}
