export {
  CALENDAR_DAYS,
  DAYS_IN_MONTH,
  formatUniverseDate as formatDateKey,
  MONTHS,
  WEEK_DAYS,
} from "../../lib/universeDate.js";

export const TEAM_KEYS = [
  "team_a",
  "team_b",
  "team_c",
  "team_d",
  "team_e",
  "team_f",
];

export const MATCH_TYPES = [
  { value: "1v1", label: "One-on-One Match", sizes: [1, 1] },
  { value: "2v2", label: "Tag Team Match", sizes: [2, 2] },
  { value: "3v3", label: "6-Man Tag Team Match", sizes: [3, 3] },
  { value: "4v4", label: "8-Man Tag Team Match", sizes: [4, 4] },
  { value: "1v2", label: "1-on-2 Handicap Match", sizes: [1, 2] },
  { value: "1v3", label: "1-on-3 Handicap Match", sizes: [1, 3] },
  { value: "2v3", label: "2-on-3 Handicap Match", sizes: [2, 3] },
  { value: "1v1v1", label: "Triple Threat Match", sizes: [1, 1, 1] },
  { value: "2v2v2", label: "Triple Threat Tag Team Match", sizes: [2, 2, 2] },
  { value: "1v1v1v1", label: "Fatal 4-Way", sizes: [1, 1, 1, 1] },
  {
    value: "2v2v2v2",
    label: "Fatal 4-Way Tag Team Match",
    sizes: [2, 2, 2, 2],
  },
  { value: "1v1v1v1v1", label: "Fatal 5-Way Match", sizes: [1, 1, 1, 1, 1] },
  { value: "1v1v1v1v1v1", label: "Six Pack Match", sizes: [1, 1, 1, 1, 1, 1] },
];

export const RUMBLE_MATCH_TYPES = [
  { value: "rumble_10", label: "Royal Rumble (10-man)", size: 10 },
  { value: "rumble_20", label: "Royal Rumble (20-man)", size: 20 },
  { value: "rumble_30", label: "Royal Rumble (30-man)", size: 30 },
];

const TEAM_SIZES_BY_TYPE = Object.fromEntries(
  MATCH_TYPES.map((matchType) => [matchType.value, matchType.sizes]),
);

export function getMatchTeams(type = "1v1") {
  if (type.startsWith("rumble_")) {
    return { isRumble: true, size: parseInt(type.split("_")[1], 10) };
  }

  const sizes = TEAM_SIZES_BY_TYPE[type] || [1, 1];
  return sizes.map((size, index) => ({
    key: TEAM_KEYS[index],
    label: `Side ${String.fromCharCode(65 + index)} / Team ${index + 1}`,
    size,
  }));
}

export function mapWrestlersToTeams(type = "1v1", wrestlerIds = []) {
  if (type.startsWith("rumble_")) {
    return { participants: wrestlerIds };
  }

  const sizes = TEAM_SIZES_BY_TYPE[type] || [1, 1];
  const result = {};
  let cursor = 0;

  sizes.forEach((size, index) => {
    result[TEAM_KEYS[index]] = wrestlerIds.slice(cursor, cursor + size);
    cursor += size;
  });

  return result;
}

export function normalizeManagers(rawManagers) {
  if (!rawManagers || typeof rawManagers !== "object" || Array.isArray(rawManagers)) {
    return {};
  }

  const normalized = {};
  Object.entries(rawManagers).forEach(([teamKey, entries]) => {
    if (!Array.isArray(entries)) return;
    const cleaned = entries
      .map((entry) => {
        if (typeof entry === "string") {
          return { wrestlerId: null, name: entry };
        }
        if (entry && typeof entry === "object") {
          return {
            wrestlerId: entry.wrestlerId ? String(entry.wrestlerId) : null,
            name: String(entry.name || ""),
          };
        }
        return null;
      })
      .filter(Boolean);

    if (cleaned.length > 0) {
      normalized[teamKey] = cleaned;
    }
  });

  return normalized;
}

export function sanitizeManagersForSave(rawManagers, matchType = "1v1") {
  if (matchType.startsWith("rumble_")) return {};
  const normalized = normalizeManagers(rawManagers);
  const activeKeys = new Set(getMatchTeams(matchType).map((team) => team.key));
  const payload = {};

  Object.entries(normalized).forEach(([teamKey, entries]) => {
    if (!activeKeys.has(teamKey)) return;
    const validEntries = entries
      .map((entry) => ({
        wrestlerId: entry.wrestlerId ? String(entry.wrestlerId) : null,
        name: String(entry.name || "").trim(),
      }))
      .filter((entry) => entry.name.length > 0 || entry.wrestlerId);

    if (validEntries.length > 0) {
      payload[teamKey] = validEntries;
    }
  });

  return payload;
}

export function getWrestlerNameById(wrestlerId, wrestlers = []) {
  if (!wrestlerId) return "";
  const found = wrestlers.find(
    (item) => String(item.id) === String(wrestlerId),
  );
  return found ? found.name : "Unknown";
}

export function getManagerDisplayName(manager, wrestlers = []) {
  if (!manager) return "";
  if (typeof manager === "string") return manager.trim();
  if (manager.wrestlerId) {
    const resolved = wrestlers.find(
      (item) => String(item.id) === String(manager.wrestlerId),
    );
    if (resolved?.name) return resolved.name;
  }
  return String(manager.name || "").trim();
}

export function getMatchWinnerOptions(match, wrestlers = []) {
  const matchType = match.match_type || "1v1";
  const matchConfig = getMatchTeams(matchType);

  if (matchConfig.isRumble) {
    const participants = (match.participants || match.wrestler_ids || [])
      .map((id) => String(id || ""))
      .filter(Boolean);

    const seen = new Set();
    const participantOptions = [];

    participants.forEach((id) => {
      if (seen.has(id)) return;
      seen.add(id);
      participantOptions.push({
        value: `rumble:${id}`,
        label: getWrestlerNameById(id, wrestlers),
      });
    });

    return [
      ...participantOptions,
      { value: "draw", label: "Draw" },
      { value: "no_contest", label: "No Contest" },
    ];
  }

  const teamOptions = matchConfig.map((team, index) => {
    const names = (match[team.key] || [])
      .map((id) => getWrestlerNameById(id, wrestlers))
      .filter(Boolean);
    return {
      value: team.key,
      label: names.length > 0 ? names.join(" & ") : `Team ${index + 1}`,
    };
  });

  return [
    ...teamOptions,
    { value: "draw", label: "Draw" },
    { value: "no_contest", label: "No Contest" },
  ];
}

export function getCurrentWinnerSelectValue(match) {
  if (!match?.winner_team) return "";
  if (match.winner_team === "rumble") {
    const winnerId = Array.isArray(match.winner_ids) ? match.winner_ids[0] : "";
    return winnerId ? `rumble:${winnerId}` : "";
  }
  return match.winner_team;
}

export function resolveWinnerUpdate(match, selectedValue) {
  if (!selectedValue) {
    return { winner_team: null, winner_ids: [] };
  }

  if (selectedValue === "draw" || selectedValue === "no_contest") {
    return { winner_team: selectedValue, winner_ids: [] };
  }

  if (selectedValue.startsWith("rumble:")) {
    const winnerId = selectedValue.slice("rumble:".length);
    return {
      winner_team: "rumble",
      winner_ids: winnerId ? [winnerId] : [],
    };
  }

  const teamMembers = (match[selectedValue] || []).filter(Boolean).map(String);
  return {
    winner_team: selectedValue,
    winner_ids: teamMembers,
  };
}

export function syncWinnerWithMatch(match) {
  const winnerTeam = match.winner_team || null;
  if (!winnerTeam) {
    return { winner_team: null, winner_ids: [] };
  }

  if (winnerTeam === "draw" || winnerTeam === "no_contest") {
    return { winner_team: winnerTeam, winner_ids: [] };
  }

  const matchType = match.match_type || "1v1";
  if (matchType.startsWith("rumble_")) {
    if (winnerTeam !== "rumble") {
      return { winner_team: null, winner_ids: [] };
    }
    const participants = new Set(
      (match.participants || match.wrestler_ids || []).filter(Boolean).map(String),
    );
    const winnerIds = (Array.isArray(match.winner_ids) ? match.winner_ids : [])
      .map(String)
      .filter((id) => participants.has(id));
    return winnerIds.length > 0
      ? { winner_team: "rumble", winner_ids: winnerIds }
      : { winner_team: null, winner_ids: [] };
  }

  const validTeamKeys = new Set(getMatchTeams(matchType).map((team) => team.key));
  if (!validTeamKeys.has(winnerTeam)) {
    return { winner_team: null, winner_ids: [] };
  }

  return {
    winner_team: winnerTeam,
    winner_ids: (match[winnerTeam] || []).filter(Boolean).map(String),
  };
}

export function getMatchWinnerSummary(match, wrestlers = []) {
  if (!match?.winner_team) return "";
  if (match.winner_team === "draw") return "Draw";
  if (match.winner_team === "no_contest") return "No Contest";

  const winnerIds =
    match.winner_team === "rumble"
      ? Array.isArray(match.winner_ids)
        ? match.winner_ids
        : []
      : (match[match.winner_team] || []).filter(Boolean).length > 0
        ? match[match.winner_team].filter(Boolean)
        : Array.isArray(match.winner_ids)
          ? match.winner_ids
          : [];

  const names = winnerIds
    .map((id) => getWrestlerNameById(id, wrestlers))
    .filter(Boolean);

  if (names.length > 0) {
    return names.join(" & ");
  }

  const teamConfig = getMatchTeams(match.match_type || "1v1");
  if (Array.isArray(teamConfig)) {
    const team = teamConfig.find((item) => item.key === match.winner_team);
    if (team) return team.label;
  }

  return "";
}

export function formatWrestlers(rosterWrestlers = []) {
  return rosterWrestlers
    .map((wrestler) => ({
      ...wrestler,
      id: wrestler.superstar_id || wrestler.id,
    }))
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
}

export function createEmptyMatch(matchNumber) {
  return {
    match_number: matchNumber,
    stipulation: "",
    match_type: "1v1",
    team_a: [""],
    team_b: [""],
    managers: {},
    winner_team: null,
    winner_ids: [],
  };
}

export function createDefaultMatches(count) {
  return Array.from({ length: count }, (_, index) =>
    createEmptyMatch(index + 1),
  );
}

export function createEmptySegment(segmentNumber, title = "") {
  return {
    segment_number: segmentNumber,
    title,
    description: "",
    selected_wrestlers: [""],
  };
}

export function createCardOrder(matches, segments) {
  return [
    ...matches.map((item, index) => ({
      type: "match",
      index,
      order: item.card_order,
    })),
    ...segments.map((item, index) => ({
      type: "segment",
      index,
      order: item.card_order,
    })),
  ]
    .sort((a, b) => {
      const aHasOrder =
        a.order !== null &&
        a.order !== undefined &&
        Number.isFinite(Number(a.order));
      const bHasOrder =
        b.order !== null &&
        b.order !== undefined &&
        Number.isFinite(Number(b.order));

      if (aHasOrder && bHasOrder && Number(a.order) !== Number(b.order)) {
        return Number(a.order) - Number(b.order);
      }
      if (aHasOrder !== bHasOrder) return aHasOrder ? -1 : 1;
      if (a.type !== b.type) return a.type === "match" ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ type, index }) => ({ type, index }));
}
