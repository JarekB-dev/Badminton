import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { Toaster, toast } from "sonner";
import { useState } from "react";
import { Id } from "../convex/_generated/dataModel";

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <main className="p-8">
        <Content />
      </main>
      <Toaster />
    </div>
  );
}

function Content() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">🏸 Badminton Court Manager</h1>
        <p className="text-xl text-gray-600">Organize your badminton matches with ease</p>
      </div>
      <BadmintonManager />
    </div>
  );
}

function BadmintonCourt({ court }: { court: { courtNumber: number; players: any[] } }) {
  const courtPlayers = court.players.filter(Boolean);
  const emptySlots = 4 - courtPlayers.length;

  return (
    <div className="relative bg-gradient-to-b from-emerald-300 to-emerald-400 rounded-lg p-6 shadow-lg">
      {/* Court Header */}
      <div className="text-center mb-4">
        <h3 className="text-xl font-bold text-white bg-black/20 rounded-full px-4 py-2 inline-block">
          Court {court.courtNumber}
        </h3>
      </div>

      {/* Badminton Court Visual */}
      <div className="relative bg-emerald-500 rounded-lg p-4 border-4 border-white">
        {/* Court Lines */}
        <div className="absolute inset-0 flex items-center justify-center">
          {/* Net line */}
          <div className="w-full h-1 bg-white/80"></div>
        </div>
        
        {/* Service lines */}
        <div className="absolute top-6 left-4 right-4 h-0.5 bg-white/60"></div>
        <div className="absolute bottom-6 left-4 right-4 h-0.5 bg-white/60"></div>
        
        {/* Center line */}
        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/60 transform -translate-x-0.5"></div>

        {/* Player Positions */}
        <div className="relative h-48 grid grid-cols-2 gap-4">
          {/* Top Side Players */}
          <div className="flex flex-col justify-start items-center pt-2 space-y-2">
            {courtPlayers.slice(0, 2).map((player, index) => (
              <div
                key={player._id}
                className="bg-blue-600 text-white px-3 py-2 rounded-full text-sm font-semibold shadow-md min-w-20 text-center"
              >
                {player.name}
              </div>
            ))}
            {/* Empty slots for top side */}
            {Array.from({ length: Math.max(0, 2 - courtPlayers.slice(0, 2).length) }).map((_, index) => (
              <div
                key={`top-empty-${index}`}
                className="bg-gray-300 text-gray-500 px-3 py-2 rounded-full text-sm italic min-w-20 text-center border-2 border-dashed border-gray-400"
              >
                Empty
              </div>
            ))}
          </div>

          {/* Bottom Side Players */}
          <div className="flex flex-col justify-end items-center pb-2 space-y-2">
            {/* Empty slots for bottom side */}
            {Array.from({ length: Math.max(0, 2 - courtPlayers.slice(2, 4).length) }).map((_, index) => (
              <div
                key={`bottom-empty-${index}`}
                className="bg-gray-300 text-gray-500 px-3 py-2 rounded-full text-sm italic min-w-20 text-center border-2 border-dashed border-gray-400"
              >
                Empty
              </div>
            ))}
            {courtPlayers.slice(2, 4).reverse().map((player, index) => (
              <div
                key={player._id}
                className="bg-red-600 text-white px-3 py-2 rounded-full text-sm font-semibold shadow-md min-w-20 text-center"
              >
                {player.name}
              </div>
            ))}
          </div>
        </div>

        {/* Net representation */}
        <div className="absolute top-1/2 left-2 right-2 transform -translate-y-1/2">
          <div className="h-2 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded-full shadow-md"></div>
          <div className="flex justify-center mt-1">
            <div className="w-8 h-1 bg-gray-800 rounded-full"></div>
          </div>
        </div>
      </div>

      {/* Court Info */}
      <div className="mt-4 text-center">
        <div className="flex justify-center space-x-4 text-sm">
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
            <span className="text-white font-medium">Team A</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-red-600 rounded-full"></div>
            <span className="text-white font-medium">Team B</span>
          </div>
        </div>
        <p className="text-white/80 text-xs mt-2">
          {courtPlayers.length}/4 players assigned
        </p>
      </div>
    </div>
  );
}

function BadmintonManager() {
  const players = useQuery(api.players.listPlayers) || [];
  const courtAssignments = useQuery(api.courts.getCurrentCourtAssignments) || [];
  const addPlayer = useMutation(api.players.addPlayer);
  const removePlayer = useMutation(api.players.removePlayer);
  const togglePlayerActive = useMutation(api.players.togglePlayerActive);
  const shufflePlayers = useMutation(api.courts.shufflePlayers);
  const clearCourts = useMutation(api.courts.clearCourts);
  const clearAllData = useMutation(api.courts.clearAllData);

  const [newPlayerName, setNewPlayerName] = useState("");
  const [isShuffling, setIsShuffling] = useState(false);

  const activePlayers = players.filter(p => p.isActive);
  const inactivePlayers = players.filter(p => !p.isActive);
  
  // Calculate sitting out players
  const playingPlayerIds = new Set(
    courtAssignments.flatMap(court => 
      court.players.filter((p): p is NonNullable<typeof p> => p !== null).map(p => p._id)
    )
  );
  const sittingOutPlayers = activePlayers.filter(player => !playingPlayerIds.has(player._id));

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;

    try {
      await addPlayer({ name: newPlayerName });
      setNewPlayerName("");
      toast.success("Player added successfully!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add player");
    }
  };

  const handleShufflePlayers = async () => {
    if (activePlayers.length === 0) {
      toast.error("No active players to shuffle");
      return;
    }

    setIsShuffling(true);
    try {
      const courtsCreated = await shufflePlayers();
      toast.success(`Players shuffled across ${courtsCreated} courts!`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to shuffle players");
    } finally {
      setIsShuffling(false);
    }
  };

  const handleClearCourts = async () => {
    try {
      await clearCourts();
      toast.success("Courts cleared!");
    } catch (error) {
      toast.error("Failed to clear courts");
    }
  };

  const handleRemovePlayer = async (playerId: Id<"players">) => {
    try {
      await removePlayer({ playerId });
      toast.success("Player removed!");
    } catch (error) {
      toast.error("Failed to remove player");
    }
  };

  const handleTogglePlayer = async (playerId: Id<"players">) => {
    try {
      await togglePlayerActive({ playerId });
    } catch (error) {
      toast.error("Failed to update player status");
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
      {/* Player Management */}
      <div className="xl:col-span-1">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-2xl font-bold mb-4 text-gray-800">🏸 Player Management</h2>
          
          {/* Add Player Form */}
          <form onSubmit={handleAddPlayer} className="mb-6">
            <div className="flex gap-2">
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Enter player name"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={!newPlayerName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add
              </button>
            </div>
          </form>

          {/* Shuffle Controls */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex flex-col gap-2">
              <button
                onClick={handleShufflePlayers}
                disabled={isShuffling || activePlayers.length === 0}
                className="w-full px-4 py-3 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
              >
                {isShuffling ? "🔄 Shuffling..." : "🎲 Shuffle Players"}
              </button>
              <button
                onClick={handleClearCourts}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 text-sm"
              >
                Clear All Courts
              </button>
              <button
                onClick={async () => {
                  try {
                    await clearAllData();
                    toast.success("All data cleared!");
                  } catch (error) {
                    toast.error("Failed to clear data");
                  }
                }}
                className="w-full px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
              >
                Clear All Data
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2 text-center">
              {activePlayers.length} active players • Smart pairing enabled
            </p>
          </div>

          {/* Active Players */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3 text-gray-700">
              ✅ Active Players ({activePlayers.length})
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {activePlayers.map((player) => (
                <div key={player._id} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                  <span className="font-medium text-gray-800">{player.name}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleTogglePlayer(player._id)}
                      className="px-2 py-1 text-xs bg-yellow-500 text-white rounded hover:bg-yellow-600"
                    >
                      Pause
                    </button>
                    <button
                      onClick={() => handleRemovePlayer(player._id)}
                      className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Inactive Players */}
          {inactivePlayers.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold mb-3 text-gray-700">
                ⏸️ Inactive Players ({inactivePlayers.length})
              </h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {inactivePlayers.map((player) => (
                  <div key={player._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <span className="text-gray-600">{player.name}</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleTogglePlayer(player._id)}
                        className="px-2 py-1 text-xs bg-emerald-500 text-white rounded hover:bg-emerald-600"
                      >
                        Play
                      </button>
                      <button
                        onClick={() => handleRemovePlayer(player._id)}
                        className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Court Display */}
      <div className="xl:col-span-2">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-2xl font-bold mb-6 text-gray-800 text-center">🏟️ Court Assignments</h2>

          {courtAssignments.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="text-6xl mb-4">🏸</div>
              <p className="text-lg">No court assignments yet.</p>
              <p className="text-sm mt-2">Add some players and click "Shuffle Players" to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {courtAssignments.map((court) => (
                <BadmintonCourt key={court.courtNumber} court={court} />
              ))}
            </div>
          )}

          {/* Sitting Out Players */}
          {sittingOutPlayers.length > 0 && (
            <div className="mt-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <h3 className="text-lg font-semibold mb-3 text-orange-800">🪑 Sitting Out ({sittingOutPlayers.length})</h3>
              <div className="grid grid-cols-2 gap-2">
                {sittingOutPlayers.map((player) => (
                  <div key={player._id} className="bg-orange-100 text-orange-800 px-3 py-2 rounded-lg text-sm font-medium text-center">
                    {player.name}
                  </div>
                ))}
              </div>
              <p className="text-orange-700 text-xs mt-2">
                These players will be included in the next shuffle
              </p>
            </div>
          )}


        </div>
      </div>
    </div>
  );
}
