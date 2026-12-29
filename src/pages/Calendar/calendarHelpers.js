export const DAYS_IN_MONTH = 28;
export const CALENDAR_DAYS = Array.from(
  { length: DAYS_IN_MONTH },
  (_, index) => index + 1,
);

export const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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

export function formatDateKey(year, monthIndex, day) {
  const month = String(monthIndex + 1).padStart(2, "0");
  const formattedDay = String(day).padStart(2, "0");
  return `${year}-${month}-${formattedDay}`;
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
