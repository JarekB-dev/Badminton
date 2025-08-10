import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

export const getCurrentCourtAssignments = query({
  args: {},
  handler: async (ctx) => {
    // Find the most recent session
    const allAssignments = await ctx.db.query("courtAssignments").order("desc").collect();
    if (allAssignments.length === 0) {
      return [];
    }
    
    const latestSessionId = allAssignments[0].sessionId;
    
    const assignments = await ctx.db
      .query("courtAssignments")
      .withIndex("by_session", (q) => q.eq("sessionId", latestSessionId))
      .collect();
    
    // Get player details for each assignment
    const courtsWithPlayers = await Promise.all(
      assignments.map(async (assignment) => {
        const players = await Promise.all(
          assignment.playerIds.map(async (playerId) => {
            const player = await ctx.db.get(playerId);
            return player;
          })
        );
        
        return {
          courtNumber: assignment.courtNumber,
          players: players.filter(Boolean),
        };
      })
    );
    
    return courtsWithPlayers.sort((a, b) => a.courtNumber - b.courtNumber);
  },
});

export const shufflePlayers = mutation({
  args: {},
  handler: async (ctx) => {
    // Get all active players
    const activePlayers = await ctx.db
      .query("players")
      .filter((q) => q.eq(q.field("isActive"), true))
      .collect();
    
    if (activePlayers.length === 0) {
      throw new Error("No active players to shuffle");
    }
    
    // Get existing partnerships
    const partnerships = await ctx.db.query("partnerships").collect();
    const partnershipMap = new Map<string, number>();
    
    partnerships.forEach(p => {
      const key1 = `${p.player1Id}-${p.player2Id}`;
      const key2 = `${p.player2Id}-${p.player1Id}`;
      partnershipMap.set(key1, p.timesPlayed);
      partnershipMap.set(key2, p.timesPlayed);
    });
    
    // Function to get partnership count between two players
    const getPartnershipCount = (p1: Id<"players">, p2: Id<"players">) => {
      return partnershipMap.get(`${p1}-${p2}`) || 0;
    };
    
    // Smart shuffle algorithm to minimize repeated partnerships
    const assignPlayersToTeams = (players: typeof activePlayers) => {
      const teams: Array<[typeof activePlayers[0], typeof activePlayers[0]]> = [];
      const usedPlayers = new Set<Id<"players">>();
      
      // Sort players by how many total partnerships they have (least partnered first)
      const sortedPlayers = [...players].sort((a, b) => {
        const aPartnerships = partnerships.filter(p => p.player1Id === a._id || p.player2Id === a._id).length;
        const bPartnerships = partnerships.filter(p => p.player1Id === b._id || p.player2Id === b._id).length;
        return aPartnerships - bPartnerships;
      });
      
      for (const player1 of sortedPlayers) {
        if (usedPlayers.has(player1._id)) continue;
        
        // Find the best partner for this player (least played together)
        let bestPartner = null;
        let minPartnerships = Infinity;
        
        for (const player2 of sortedPlayers) {
          if (usedPlayers.has(player2._id) || player1._id === player2._id) continue;
          
          const partnershipCount = getPartnershipCount(player1._id, player2._id);
          if (partnershipCount < minPartnerships) {
            minPartnerships = partnershipCount;
            bestPartner = player2;
          }
        }
        
        if (bestPartner) {
          teams.push([player1, bestPartner]);
          usedPlayers.add(player1._id);
          usedPlayers.add(bestPartner._id);
        }
      }
      
      return teams;
    };
    
    // Create teams with smart pairing
    const teams = assignPlayersToTeams(activePlayers);
    
    // Shuffle teams for court assignment
    const shuffledTeams = [...teams];
    for (let i = shuffledTeams.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledTeams[i], shuffledTeams[j]] = [shuffledTeams[j], shuffledTeams[i]];
    }
    
    // Create new session ID
    const sessionId = `session_${Date.now()}`;
    
    // Clear previous assignments
    const oldAssignments = await ctx.db.query("courtAssignments").collect();
    await Promise.all(
      oldAssignments.map(assignment => ctx.db.delete(assignment._id))
    );
    
    // Assign teams to courts (2 teams per court, 4 courts max)
    const courts = [];
    for (let courtNum = 1; courtNum <= 4; courtNum++) {
      const startIndex = (courtNum - 1) * 2;
      const endIndex = startIndex + 2;
      const courtTeams = shuffledTeams.slice(startIndex, endIndex);
      
      if (courtTeams.length > 0) {
        const courtPlayers = courtTeams.flat();
        courts.push({
          courtNumber: courtNum,
          playerIds: courtPlayers.map(p => p._id),
          sessionId,
        });
        
        // Update partnership records for all players on this court
        for (let i = 0; i < courtPlayers.length; i++) {
          for (let j = i + 1; j < courtPlayers.length; j++) {
            const player1Id = courtPlayers[i]._id;
            const player2Id = courtPlayers[j]._id;
            
            // Find existing partnership
            const existingPartnership = await ctx.db
              .query("partnerships")
              .filter((q) => 
                q.or(
                  q.and(q.eq(q.field("player1Id"), player1Id), q.eq(q.field("player2Id"), player2Id)),
                  q.and(q.eq(q.field("player1Id"), player2Id), q.eq(q.field("player2Id"), player1Id))
                )
              )
              .first();
            
            if (existingPartnership) {
              // Update existing partnership
              await ctx.db.patch(existingPartnership._id, {
                timesPlayed: existingPartnership.timesPlayed + 1,
              });
            } else {
              // Create new partnership
              await ctx.db.insert("partnerships", {
                player1Id,
                player2Id,
                timesPlayed: 1,
              });
            }
          }
        }
      }
    }
    
    // Insert new court assignments
    await Promise.all(
      courts.map(court => ctx.db.insert("courtAssignments", court))
    );
    
    return courts.length;
  },
});

export const clearCourts = mutation({
  args: {},
  handler: async (ctx) => {
    const assignments = await ctx.db.query("courtAssignments").collect();
    await Promise.all(
      assignments.map(assignment => ctx.db.delete(assignment._id))
    );
  },
});

export const clearAllData = mutation({
  args: {},
  handler: async (ctx) => {
    // Clear all players
    const players = await ctx.db.query("players").collect();
    await Promise.all(players.map(player => ctx.db.delete(player._id)));
    
    // Clear all court assignments
    const assignments = await ctx.db.query("courtAssignments").collect();
    await Promise.all(assignments.map(assignment => ctx.db.delete(assignment._id)));
    
    // Clear all partnerships
    const partnerships = await ctx.db.query("partnerships").collect();
    await Promise.all(partnerships.map(partnership => ctx.db.delete(partnership._id)));
  },
});
