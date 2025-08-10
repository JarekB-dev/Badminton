import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const applicationTables = {
  players: defineTable({
    name: v.string(),
    isActive: v.boolean(),
  }),
  courtAssignments: defineTable({
    courtNumber: v.number(),
    playerIds: v.array(v.id("players")),
    sessionId: v.string(),
  }).index("by_session", ["sessionId"]),
  partnerships: defineTable({
    player1Id: v.id("players"),
    player2Id: v.id("players"),
    timesPlayed: v.number(),
  }).index("by_player1", ["player1Id"])
    .index("by_player2", ["player2Id"]),
};

export default defineSchema(applicationTables);
