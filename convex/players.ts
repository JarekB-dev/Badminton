import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const listPlayers = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("players").collect();
  },
});

export const addPlayer = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    if (!args.name.trim()) {
      throw new Error("Player name cannot be empty");
    }
    
    // Check if player already exists
    const existingPlayer = await ctx.db
      .query("players")
      .filter((q) => q.eq(q.field("name"), args.name.trim()))
      .first();
    
    if (existingPlayer) {
      throw new Error("Player with this name already exists");
    }
    
    return await ctx.db.insert("players", {
      name: args.name.trim(),
      isActive: true,
    });
  },
});

export const removePlayer = mutation({
  args: { playerId: v.id("players") },
  handler: async (ctx, args) => {
    const player = await ctx.db.get(args.playerId);
    if (!player) {
      throw new Error("Player not found");
    }

    await ctx.db.delete(args.playerId);
  },
});

export const togglePlayerActive = mutation({
  args: { playerId: v.id("players") },
  handler: async (ctx, args) => {
    const player = await ctx.db.get(args.playerId);
    if (!player) {
      throw new Error("Player not found");
    }
    
    await ctx.db.patch(args.playerId, {
      isActive: !player.isActive,
    });
  },
});
