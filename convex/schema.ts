import { defineSchema, defineTable } from "convex/server"
import { authTables } from "@convex-dev/auth/server"
import { v } from "convex/values"

export default defineSchema({
  ...authTables,
  stays: defineTable({
    date: v.string(),
    guestName: v.string(),
  })
    .index("by_date", ["date"])
    .index("by_guestName_and_date", ["guestName", "date"]),
})
