import { useCallback, useEffect, useState } from "react";
import { BsThreeDotsVertical } from "react-icons/bs";
import { TiPlus } from "react-icons/ti";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import LoadingSpinner from "../../components/LoadingSpinner.jsx";
import { useAuth } from "../../context/useAuth.js";
import { supabase } from "../../lib/supabaseClient.js";
import {
  getSavedCalendarPosition,
  saveCalendarPosition,
} from "../../lib/universeDate.js";
import AddShowModal from "./AddShowModal.jsx";
import BookingModal from "./BookingModal.jsx";
import DayShowsModal from "./DayShowsModal.jsx";
import ManageEventsModal from "./ManageEventsModal.jsx";
import ViewCardModal from "./ViewCardModal.jsx";
import {
  CALENDAR_DAYS,
  createCardOrder,
  createDefaultMatches,
  createEmptyMatch,
  createEmptySegment,
  formatDateKey,
  formatWrestlers,
  mapWrestlersToTeams,
  MONTHS,
  normalizeManagers,
  resolveWinnerUpdate,
  sanitizeManagersForSave,
  syncWinnerWithMatch,
  TEAM_KEYS,
  WEEK_DAYS,
} from "./calendarHelpers.js";
import styles from "./calendar.module.css";

function formatStoredMatches(matches = []) {
  return matches.map((match) => {
    const matchType = match.match_type || "1v1";
    return {
      ...match,
      stipulation: match.stipulation || "",
      match_type: matchType,
      managers: normalizeManagers(match.managers),
      winner_team: match.winner_team || null,
      winner_ids: Array.isArray(match.winner_ids) ? match.winner_ids : [],
      ...mapWrestlersToTeams(matchType, match.wrestler_ids || []),
    };
  });
}

async function fetchShowCard(showId, userId) {
  const [matchesRes, segmentsRes] = await Promise.all([
    supabase
      .from("matches")
      .select("*")
      .eq("show_id", showId)
      .eq("user_id", userId)
      .order("match_number", { ascending: true }),
    supabase
      .from("segments")
      .select("*")
      .eq("show_id", showId)
      .eq("user_id", userId)
      .order("segment_number", { ascending: true }),
  ]);

  const error = matchesRes.error || segmentsRes.error;
  if (error) throw error;

  return {
    matches: matchesRes.data || [],
    segments: segmentsRes.data || [],
  };
}

export default function Calendar() {
  const { user } = useAuth();
  const initialPosition = getSavedCalendarPosition(user?.id);

  const [currentMonthIndex, setCurrentMonthIndex] = useState(
    initialPosition.monthIndex,
  );
  const [currentYear, setCurrentYear] = useState(initialPosition.year);
  const [selectedDay, setSelectedDay] = useState(null);

  const [shows, setShows] = useState([]);
  const [brands, setBrands] = useState([]);
  const [wrestlers, setWrestlers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [showManageEventsModal, setShowManageEventsModal] = useState(false);
  const [returnToAddShowAfterEvent, setReturnToAddShowAfterEvent] =
    useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [dayShowsModalDay, setDayShowsModalDay] = useState(null);
  const [mobileMenuDay, setMobileMenuDay] = useState(null);
  const [activeShow, setActiveShow] = useState(null);
  const [updatingShowStatus, setUpdatingShowStatus] = useState(false);

  const [newBrandId, setNewBrandId] = useState("");
  const [newMatchesCount, setNewMatchesCount] = useState(3);

  const [matchesData, setMatchesData] = useState([]);
  const [segmentsData, setSegmentsData] = useState([]);
  const [cardOrder, setCardOrder] = useState([]);

  useEffect(() => {
    if (!user?.id) return;
    const saved = getSavedCalendarPosition(user.id);
    setCurrentYear(saved.year);
    setCurrentMonthIndex(saved.monthIndex);
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    saveCalendarPosition(user.id, {
      year: currentYear,
      monthIndex: currentMonthIndex,
      day: selectedDay ?? undefined,
    });
  }, [user?.id, currentYear, currentMonthIndex, selectedDay]);

  const fetchInitialData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError("");

    try {
      const [showsRes, eventsRes, wrestlersRes] = await Promise.all([
        supabase.from("shows").select("*").eq("user_id", user.id),
        supabase
          .from("events")
          .select("*")
          .or(`user_id.is.null,user_id.eq.${user.id}`),
        supabase
          .from("user_superstars")
          .select("id, superstar_id, name, image_url")
          .eq("user_id", user.id),
      ]);

      const queryError =
        showsRes.error || eventsRes.error || wrestlersRes.error;
      if (queryError) {
        console.error("Failed to load calendar data:", queryError.message);
        setLoadError("Could not load all calendar data.");
      }

      if (eventsRes.data) setBrands(eventsRes.data);

      if (showsRes.data && eventsRes.data) {
        const formattedShows = showsRes.data.map((show) => {
          const eventId = show.brand_id || show.event_id;
          const matchedEvent = eventsRes.data.find(
            (event) => String(event.id) === String(eventId),
          );
          return { ...show, events: matchedEvent || null };
        });
        setShows(formattedShows);
      }

      if (wrestlersRes.data) {
        setWrestlers(formatWrestlers(wrestlersRes.data));
      }
    } catch (error) {
      console.error("Unexpected error loading calendar:", error);
      setLoadError("Could not load calendar data.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  useEffect(() => {
    if (mobileMenuDay === null) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMobileMenuDay(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuDay]);

  const prevMonth = () => {
    if (currentMonthIndex > 0) {
      setCurrentMonthIndex((month) => month - 1);
    } else {
      setCurrentMonthIndex(MONTHS.length - 1);
      setCurrentYear((year) => year - 1);
    }
    setSelectedDay(null);
    setDayShowsModalDay(null);
    setMobileMenuDay(null);
  };

  const nextMonth = () => {
    if (currentMonthIndex < MONTHS.length - 1) {
      setCurrentMonthIndex((month) => month + 1);
    } else {
      setCurrentMonthIndex(0);
      setCurrentYear((year) => year + 1);
    }
    setSelectedDay(null);
    setDayShowsModalDay(null);
    setMobileMenuDay(null);
  };

  const handleCreateEvent = async (payload) => {
    if (!user) throw new Error("You must be signed in to create an event.");

    const { data, error } = await supabase
      .from("events")
      .insert([
        {
          event_name: payload.event_name,
          image_url: payload.image_url,
          user_id: user.id,
        },
      ])
      .select("*")
      .single();

    if (error) throw error;

    setBrands((prev) => [...prev, data]);
    setNewBrandId(String(data.id));
    return data;
  };

  const handleUpdateEvent = async (eventId, payload) => {
    if (!user) throw new Error("You must be signed in to update an event.");

    const { data, error } = await supabase
      .from("events")
      .update({
        event_name: payload.event_name,
        image_url: payload.image_url,
      })
      .eq("id", eventId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) throw error;

    setBrands((prev) =>
      prev.map((item) => (String(item.id) === String(eventId) ? data : item)),
    );
    setShows((prev) =>
      prev.map((show) =>
        String(show.brand_id || show.event_id) === String(eventId)
          ? { ...show, events: data }
          : show,
      ),
    );
    return data;
  };

  const handleDeleteEvent = async (eventId) => {
    if (!user) throw new Error("You must be signed in to delete an event.");

    const usedInShows = shows.some(
      (show) => String(show.brand_id || show.event_id) === String(eventId),
    );
    if (usedInShows) {
      throw new Error(
        "This event is currently used by scheduled shows. Delete those shows first.",
      );
    }

    const { error } = await supabase
      .from("events")
      .delete()
      .eq("id", eventId)
      .eq("user_id", user.id);

    if (error) throw error;

    setBrands((prev) => {
      const next = prev.filter((item) => String(item.id) !== String(eventId));
      if (String(newBrandId) === String(eventId)) {
        setNewBrandId(next[0]?.id ? String(next[0].id) : "");
      }
      return next;
    });
  };

  const handleOpenAddModal = (dayNumber) => {
    setSelectedDay(dayNumber);
    setNewBrandId(brands[0]?.id || "");
    setNewMatchesCount(3);
    setShowAddModal(true);
  };

  const handleCreateShow = async (showPayload) => {
    const targetBrandId = showPayload?.brandId || newBrandId || brands[0]?.id;
    const targetMatches = showPayload?.matchesCount || newMatchesCount || 1;
    const targetDay = showPayload?.day || selectedDay;

    if (!targetDay || !targetBrandId || !user) return;

    const dateKey = formatDateKey(currentYear, currentMonthIndex, targetDay);
    const { data, error } = await supabase
      .from("shows")
      .insert([
        {
          date: dateKey,
          brand_id: Number(targetBrandId),
          matches_count: Number(targetMatches),
          is_booked: false,
          is_completed: false,
          user_id: user.id,
        },
      ])
      .select("*");

    if (error) {
      alert("Could not create show: " + error.message);
      return;
    }

    if (data?.length > 0) {
      const selectedEvent = brands.find(
        (brand) => String(brand.id) === String(targetBrandId),
      );
      setShows((prev) => [
        ...prev,
        { ...data[0], events: selectedEvent || null },
      ]);
      setShowAddModal(false);
    }
  };

  const handleDeleteShow = async (showId) => {
    if (!user) return;
    const show = shows.find((item) => item.id === showId);
    const eventName =
      show?.events?.event_name || show?.events?.name || "this show";
    if (!window.confirm(`Delete ${eventName} on ${show?.date}?`)) return;

    const { error } = await supabase
      .from("shows")
      .delete()
      .eq("id", showId)
      .eq("user_id", user.id);

    if (error) {
      alert("Could not delete show: " + error.message);
      return;
    }

    setShows((prev) => prev.filter((item) => item.id !== showId));
  };

  const handleOpenBookingModal = async (show) => {
    if (!user) return;

    const { data: rosterWrestlers, error: wrestlersError } = await supabase
      .from("user_superstars")
      .select("id, superstar_id, name, image_url")
      .eq("user_id", user.id);

    if (wrestlersError) {
      console.error("Failed to refresh booking roster:", wrestlersError);
      alert("Could not load wrestlers: " + wrestlersError.message);
      return;
    }

    setWrestlers(formatWrestlers(rosterWrestlers || []));
    setActiveShow(show);
    setDayShowsModalDay(null);
    setMobileMenuDay(null);

    let nextMatches = createDefaultMatches(show.matches_count);
    let nextSegments = [createEmptySegment(1, "Open Promo")];

    if (show.is_booked) {
      try {
        const { matches, segments } = await fetchShowCard(show.id, user.id);

        if (matches.length > 0) {
          nextMatches = formatStoredMatches(matches);
        }
        if (segments.length > 0) {
          nextSegments = segments.map((segment) => ({
            ...segment,
            title: segment.title || "",
            description: segment.description || "",
            selected_wrestlers: segment.wrestler_ids || [""],
          }));
        }
      } catch (cardError) {
        console.error("Failed to load booking:", cardError.message);
        alert("Could not load matches and segments for this show.");
        return;
      }
    }

    setMatchesData(nextMatches);
    setSegmentsData(nextSegments);
    setCardOrder(createCardOrder(nextMatches, nextSegments));
    setShowBookingModal(true);
  };

  const handleOpenEditModal = (show) => {
    setShowViewModal(false);
    handleOpenBookingModal(show);
  };

  const removeCardItem = (type, index) => {
    setCardOrder((current) =>
      current
        .filter((item) => item.type !== type || item.index !== index)
        .map((item) => ({
          ...item,
          index:
            item.type === type && item.index > index
              ? item.index - 1
              : item.index,
        })),
    );
  };

  const handleRemoveMatch = (index) => {
    setMatchesData((current) => current.filter((_, idx) => idx !== index));
    removeCardItem("match", index);
  };

  const handleRemoveSegment = (index) => {
    setSegmentsData((current) => current.filter((_, idx) => idx !== index));
    removeCardItem("segment", index);
  };

  const handleMatchChange = (index, field, value) => {
    setMatchesData((current) =>
      current.map((match, matchIndex) => {
        if (matchIndex !== index) return match;
        const updated = { ...match, [field]: value };
        if (field === "match_type") {
          return { ...updated, ...syncWinnerWithMatch(updated) };
        }
        return updated;
      }),
    );
  };

  const handleTeamWrestlerSelect = (
    matchIndex,
    teamKey,
    wrestlerIndex,
    wrestlerId,
  ) => {
    setMatchesData((current) =>
      current.map((match, index) => {
        if (index !== matchIndex) return match;
        const teamArray = match[teamKey] ? [...match[teamKey]] : [];
        teamArray[wrestlerIndex] = wrestlerId;
        const updated = { ...match, [teamKey]: teamArray };
        return { ...updated, ...syncWinnerWithMatch(updated) };
      }),
    );
  };

  const handleAddManager = (matchIndex, teamKey) => {
    setMatchesData((current) =>
      current.map((match, index) => {
        if (index !== matchIndex) return match;
        const currentManagers = match.managers || {};
        const teamManagers = currentManagers[teamKey] || [];
        return {
          ...match,
          managers: {
            ...currentManagers,
            [teamKey]: [...teamManagers, { wrestlerId: null, name: "" }],
          },
        };
      }),
    );
  };

  const handleManagerChange = (matchIndex, teamKey, managerIdx, nextValue) => {
    setMatchesData((current) =>
      current.map((match, index) => {
        if (index !== matchIndex) return match;
        const currentManagers = match.managers || {};
        const teamManagers = currentManagers[teamKey] || [];
        return {
          ...match,
          managers: {
            ...currentManagers,
            [teamKey]: teamManagers.map((entry, idx) =>
              idx === managerIdx ? nextValue : entry,
            ),
          },
        };
      }),
    );
  };

  const handleRemoveManager = (matchIndex, teamKey, managerIdx) => {
    setMatchesData((current) =>
      current.map((match, index) => {
        if (index !== matchIndex) return match;
        const currentManagers = match.managers || {};
        const teamManagers = (currentManagers[teamKey] || []).filter(
          (_, idx) => idx !== managerIdx,
        );
        return {
          ...match,
          managers: {
            ...currentManagers,
            [teamKey]: teamManagers,
          },
        };
      }),
    );
  };

  const handleMatchWinnerChange = (matchIndex, selectedValue) => {
    setMatchesData((current) =>
      current.map((match, index) =>
        index === matchIndex
          ? { ...match, ...resolveWinnerUpdate(match, selectedValue) }
          : match,
      ),
    );
  };

  const handleQuickWinnerChange = async (matchIndex, selectedValue) => {
    if (!user) return;
    const targetMatch = matchesData[matchIndex];
    if (!targetMatch?.id) return;

    const winnerPatch = resolveWinnerUpdate(targetMatch, selectedValue);

    setMatchesData((current) =>
      current.map((match, index) =>
        index === matchIndex ? { ...match, ...winnerPatch } : match,
      ),
    );

    const { error } = await supabase
      .from("matches")
      .update(winnerPatch)
      .eq("id", targetMatch.id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to save match winner:", error.message);
      alert("Could not save match winner: " + error.message);
      setMatchesData((current) =>
        current.map((match, index) =>
          index === matchIndex ? targetMatch : match,
        ),
      );
    }
  };

  const handleToggleShowCompleted = async (show, nextCompleted) => {
    if (!user || !show) return;
    setUpdatingShowStatus(true);

    const { error } = await supabase
      .from("shows")
      .update({ is_completed: nextCompleted })
      .eq("id", show.id)
      .eq("user_id", user.id);

    setUpdatingShowStatus(false);

    if (error) {
      console.error("Failed to update show completion:", error.message);
      alert(
        `Could not update show status: ${error.message}. Apply the latest migration in Supabase if needed.`,
      );
      return;
    }

    setShows((prev) =>
      prev.map((item) =>
        item.id === show.id ? { ...item, is_completed: nextCompleted } : item,
      ),
    );
    setActiveShow((prev) =>
      prev && prev.id === show.id
        ? { ...prev, is_completed: nextCompleted }
        : prev,
    );
  };

  const handleAddCard = (type, afterIndex) => {
    const isMatch = type === "match";
    const newIndex = isMatch ? matchesData.length : segmentsData.length;

    if (isMatch) {
      setMatchesData((current) => [...current, createEmptyMatch(newIndex + 1)]);
    } else {
      setSegmentsData((current) => [
        ...current,
        createEmptySegment(newIndex + 1),
      ]);
    }

    setCardOrder((current) => {
      const updated = [...current];
      updated.splice(afterIndex + 1, 0, { type, index: newIndex });
      return updated;
    });
  };

  const handleMoveCard = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= cardOrder.length) return;

    setCardOrder((current) => {
      const updated = [...current];
      [updated[index], updated[targetIndex]] = [
        updated[targetIndex],
        updated[index],
      ];
      return updated;
    });
  };

  const handleSegmentChange = (index, field, value) => {
    setSegmentsData((current) =>
      current.map((segment, segmentIndex) =>
        segmentIndex === index ? { ...segment, [field]: value } : segment,
      ),
    );
  };

  const handleSegmentWrestlerSelect = (
    segmentIndex,
    wrestlerIndex,
    wrestlerId,
  ) => {
    setSegmentsData((current) =>
      current.map((segment, index) =>
        index === segmentIndex
          ? {
              ...segment,
              selected_wrestlers: segment.selected_wrestlers.map((id, idx) =>
                idx === wrestlerIndex ? wrestlerId : id,
              ),
            }
          : segment,
      ),
    );
  };

  const handleAddWrestlerToSegment = (segmentIndex) => {
    setSegmentsData((current) =>
      current.map((segment, index) =>
        index === segmentIndex
          ? {
              ...segment,
              selected_wrestlers: [...segment.selected_wrestlers, ""],
            }
          : segment,
      ),
    );
  };

  const handleSaveBooking = async () => {
    if (!activeShow || !user) return;

    const [matchesSchemaCheck, segmentsSchemaCheck] = await Promise.all([
      supabase
        .from("matches")
        .select("card_order, managers, winner_team, winner_ids")
        .limit(0),
      supabase.from("segments").select("card_order").limit(0),
    ]);
    const schemaError = matchesSchemaCheck.error || segmentsSchemaCheck.error;
    if (schemaError) {
      console.error("Could not verify show-card schema support:", schemaError);
      alert(
        `Could not save this card: ${schemaError.message}. Apply the latest Supabase migration and try again.`,
      );
      return;
    }

    if (activeShow.is_booked) {
      const [matchesDelete, segmentsDelete] = await Promise.all([
        supabase
          .from("matches")
          .delete()
          .eq("show_id", activeShow.id)
          .eq("user_id", user.id),
        supabase
          .from("segments")
          .delete()
          .eq("show_id", activeShow.id)
          .eq("user_id", user.id),
      ]);
      const deleteError = matchesDelete.error || segmentsDelete.error;
      if (deleteError) {
        console.error("Failed to replace show card:", deleteError.message);
        alert("Could not replace the card. Check the show before trying again.");
        return;
      }
    }

    let matchNumber = 0;
    let segmentNumber = 0;
    const matchesPayload = [];
    const segmentsPayload = [];

    cardOrder.forEach((card, cardIndex) => {
      if (card.type === "match") {
        const match = matchesData[card.index];
        if (!match) return;

        const matchType = match.match_type || "1v1";
        const allWrestlerIds =
          match.participants ||
          TEAM_KEYS.flatMap((teamKey) => match[teamKey] || []);
        const syncedWinner = syncWinnerWithMatch(match);

        matchesPayload.push({
          show_id: activeShow.id,
          match_number: ++matchNumber,
          card_order: cardIndex + 1,
          stipulation: match.stipulation || "",
          match_type: matchType,
          wrestler_ids: allWrestlerIds.filter(Boolean),
          managers: sanitizeManagersForSave(match.managers, matchType),
          winner_team: syncedWinner.winner_team,
          winner_ids: syncedWinner.winner_ids,
          user_id: user.id,
        });
      } else {
        const segment = segmentsData[card.index];
        if (!segment) return;

        segmentsPayload.push({
          show_id: activeShow.id,
          segment_number: ++segmentNumber,
          card_order: cardIndex + 1,
          title: segment.title || "Segment",
          description: segment.description || "",
          wrestler_ids: segment.selected_wrestlers.filter(Boolean),
          user_id: user.id,
        });
      }
    });

    if (matchesPayload.length > 0) {
      const { error: matchesError } = await supabase
        .from("matches")
        .insert(matchesPayload);

      if (matchesError) {
        alert("Could not save matches: " + matchesError.message);
        return;
      }
    }

    if (segmentsPayload.length > 0) {
      const { error: segmentsError } = await supabase
        .from("segments")
        .insert(segmentsPayload);

      if (segmentsError) {
        alert("Could not save segments: " + segmentsError.message);
        return;
      }
    }

    const { error: showUpdateError } = await supabase
      .from("shows")
      .update({
        is_booked: true,
        matches_count: matchesData.length,
      })
      .eq("id", activeShow.id)
      .eq("user_id", user.id);

    if (showUpdateError) {
      alert("Could not update show status: " + showUpdateError.message);
      return;
    }

    setShows((prev) =>
      prev.map((show) =>
        show.id === activeShow.id
          ? { ...show, is_booked: true, matches_count: matchesData.length }
          : show,
      ),
    );
    setShowBookingModal(false);
  };

  const handleOpenViewModal = async (show) => {
    if (!user) return;
    setActiveShow(show);
    setDayShowsModalDay(null);
    setMobileMenuDay(null);

    try {
      const { matches, segments } = await fetchShowCard(show.id, user.id);
      const formattedMatches = formatStoredMatches(matches);
      setMatchesData(formattedMatches);
      setSegmentsData(segments);
      setCardOrder(createCardOrder(formattedMatches, segments));
      setShowViewModal(true);
    } catch (queryError) {
      console.error("Failed to load show card:", queryError.message);
      alert("Could not load this show's card.");
    }
  };

  if (loading) {
    return (
      <div aria-busy="true" className={styles.loadingState}>
        <LoadingSpinner />
      </div>
    );
  }

  const dayShowsForModal = dayShowsModalDay
    ? shows.filter(
        (show) =>
          show.date ===
          formatDateKey(currentYear, currentMonthIndex, dayShowsModalDay),
      )
    : [];

  const mobileMenuShows = mobileMenuDay
    ? shows.filter(
        (show) =>
          show.date ===
          formatDateKey(currentYear, currentMonthIndex, mobileMenuDay),
      )
    : [];

  const customEvents = brands.filter(
    (eventItem) => user && String(eventItem.user_id) === String(user.id),
  );

  return (
    <>
      <section
        className={styles.calendarContainer}
        aria-labelledby="calendar-title"
      >
        {loadError && (
          <p role="alert" className={styles.loadError}>
            {loadError}
          </p>
        )}

        <div className={styles.calendarHeader}>
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
          >
            <IoIosArrowBack />
          </button>
          <div className={styles.calendarTitleGroup}>
            <h1 id="calendar-title" aria-live="polite">
              {MONTHS[currentMonthIndex]} {currentYear}
            </h1>
            <button
              type="button"
              className={styles.manageEventsBtn}
              onClick={() => {
                setReturnToAddShowAfterEvent(false);
                setShowManageEventsModal(true);
              }}
            >
              + Custom events
            </button>
          </div>
          <button type="button" onClick={nextMonth} aria-label="Next month">
            <IoIosArrowForward />
          </button>
        </div>

        <div className={styles.calendarWeekdays}>
          {WEEK_DAYS.map((day) => (
            <div key={day} className={styles.weekday}>
              {day}
            </div>
          ))}
        </div>

        <div className={styles.calendarDays}>
          {CALENDAR_DAYS.map((dayNumber) => {
            const isSelected = selectedDay === dayNumber;
            const dateKey = formatDateKey(
              currentYear,
              currentMonthIndex,
              dayNumber,
            );
            const dayShows = shows.filter((show) => show.date === dateKey);
            const singleShow = dayShows.length === 1 ? dayShows[0] : null;
            const allCompleted =
              dayShows.length > 0 &&
              dayShows.every((show) => Boolean(show.is_completed));

            return (
              <div
                key={dayNumber}
                className={`${styles.dayCell} ${
                  dayShows.length > 0 ? styles.hasShow : ""
                } ${allCompleted ? styles.completedShow : ""} ${
                  isSelected ? styles.selected : ""
                }`}
                role="group"
                aria-label={`Day ${dayNumber} of ${MONTHS[currentMonthIndex]}${
                  dayShows.length > 0
                    ? `, ${dayShows.length} show${dayShows.length > 1 ? "s" : ""} scheduled`
                    : ""
                }`}
              >
                <div className={styles.dayHeader}>
                  <button
                    type="button"
                    className={styles.selectDay}
                    aria-label={`Select day ${dayNumber} of ${MONTHS[currentMonthIndex]}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDay(dayNumber)}
                  >
                    {dayNumber}
                  </button>

                  {dayShows.length > 0 && (
                    <div className={styles.dayHeaderActions}>
                      {allCompleted && (
                        <span
                          className={styles.completedTick}
                          title="Completed"
                          aria-label="Show completed"
                        >
                          ✓
                        </span>
                      )}
                      <button
                        type="button"
                        className={styles.headerAddBtn}
                        aria-label={`Add another show on day ${dayNumber}`}
                        title="Add another show"
                        onClick={() => handleOpenAddModal(dayNumber)}
                      >
                        <TiPlus />
                      </button>
                      {singleShow && (
                        <button
                          type="button"
                          className={styles.deleteCardBtn}
                          aria-label={`Delete show on day ${dayNumber}`}
                          onClick={() => handleDeleteShow(singleShow.id)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {singleShow ? (
                  <div className={styles.showContent}>
                    {singleShow.events?.image_url && (
                      <img
                        src={singleShow.events.image_url}
                        alt={
                          singleShow.events.event_name ||
                          singleShow.events.name ||
                          "Event"
                        }
                        className={styles.brandIcon}
                      />
                    )}

                    <small
                      className={styles.matchesCount}
                      aria-label={`${singleShow.matches_count} matches`}
                    >
                      {singleShow.matches_count}{" "}
                      <span className={styles.matchesLabel}>MATCHES</span>
                    </small>

                    {singleShow.is_booked ? (
                      <div
                        className={`${styles.actionGroup} ${styles.desktopOnly}`}
                      >
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.viewBtn}`}
                          onClick={() => handleOpenViewModal(singleShow)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.editBtn}`}
                          onClick={() => handleOpenBookingModal(singleShow)}
                        >
                          Edit
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`${styles.actionBtn} ${styles.desktopOnly}`}
                        onClick={() => handleOpenBookingModal(singleShow)}
                      >
                        Book
                      </button>
                    )}
                  </div>
                ) : dayShows.length > 1 ? (
                  <div className={styles.showContent}>
                    <div className={styles.multiShowLogos}>
                      {dayShows.slice(0, 3).map((show) =>
                        show.events?.image_url ? (
                          <img
                            key={show.id}
                            src={show.events.image_url}
                            alt={
                              show.events.event_name ||
                              show.events.name ||
                              "Event"
                            }
                            className={styles.multiBrandIcon}
                          />
                        ) : (
                          <span key={show.id} className={styles.multiShowDot}>
                            {(show.events?.event_name || show.events?.name || "S").slice(
                              0,
                              3,
                            )}
                          </span>
                        ),
                      )}
                    </div>

                    <small className={styles.matchesCount}>
                      {dayShows.length}{" "}
                      <span className={styles.matchesLabel}>SHOWS</span>
                    </small>

                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.viewBtn} ${styles.desktopOnly}`}
                      onClick={() => {
                        setSelectedDay(dayNumber);
                        setDayShowsModalDay(dayNumber);
                      }}
                    >
                      Shows
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.addShow}
                    onClick={() => handleOpenAddModal(dayNumber)}
                    aria-label={`Add show on day ${dayNumber}`}
                  >
                    <TiPlus />
                  </button>
                )}

                {dayShows.length > 0 && (
                  <button
                    type="button"
                    className={styles.mobileMenuBtn}
                    aria-label={`Open options for day ${dayNumber}`}
                    aria-expanded={mobileMenuDay === dayNumber}
                    onClick={() => {
                      setSelectedDay(dayNumber);
                      setMobileMenuDay((current) =>
                        current === dayNumber ? null : dayNumber,
                      );
                    }}
                  >
                    <BsThreeDotsVertical aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {selectedDay && (
          <div
            className={styles.selectedInfo}
            role="status"
            aria-live="polite"
          >
            Selected day:{" "}
            <strong>
              {selectedDay} {MONTHS[currentMonthIndex]} {currentYear}
            </strong>
          </div>
        )}
      </section>

      {mobileMenuDay !== null && mobileMenuShows.length > 0 && (
        <div
          className={styles.mobileSheetBackdrop}
          onClick={() => setMobileMenuDay(null)}
        >
          <div
            className={styles.mobileSheet}
            role="region"
            aria-label={`Options for day ${mobileMenuDay}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.mobileSheetHandle} aria-hidden="true" />
            <div className={styles.mobileSheetTitle}>
              {mobileMenuDay} {MONTHS[currentMonthIndex]} {currentYear}
            </div>

            {mobileMenuShows.map((show) => {
              const eventName =
                show.events?.event_name || show.events?.name || "Show";

              return (
                <div key={show.id} className={styles.mobileSheetGroup}>
                  <span className={styles.mobileSheetShowLabel}>
                    {eventName}
                    {show.is_completed ? " · ✓" : ""}
                  </span>
                  <div className={styles.mobileSheetActions}>
                    {show.is_booked ? (
                      <>
                        <button
                          type="button"
                          className={`${styles.mobileSheetBtn} ${styles.mobileSheetBtnView}`}
                          onClick={() => handleOpenViewModal(show)}
                        >
                          View card
                        </button>
                        <button
                          type="button"
                          className={styles.mobileSheetBtn}
                          onClick={() => handleOpenBookingModal(show)}
                        >
                          Edit card
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={`${styles.mobileSheetBtn} ${styles.mobileSheetBtnPrimary}`}
                        onClick={() => handleOpenBookingModal(show)}
                      >
                        Book card
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${styles.mobileSheetBtn} ${styles.mobileSheetBtnDanger}`}
                      onClick={() => {
                        setMobileMenuDay(null);
                        handleDeleteShow(show.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              className={`${styles.mobileSheetBtn} ${styles.mobileSheetAddBtn}`}
              onClick={() => {
                const targetDay = mobileMenuDay;
                setMobileMenuDay(null);
                handleOpenAddModal(targetDay);
              }}
            >
              + Add show
            </button>
          </div>
        </div>
      )}

      {dayShowsModalDay !== null && (
        <DayShowsModal
          dayNumber={dayShowsModalDay}
          monthName={MONTHS[currentMonthIndex]}
          year={currentYear}
          shows={dayShowsForModal}
          onClose={() => setDayShowsModalDay(null)}
          onAddShow={() => {
            const targetDay = dayShowsModalDay;
            setDayShowsModalDay(null);
            handleOpenAddModal(targetDay);
          }}
          onOpenBooking={handleOpenBookingModal}
          onOpenView={handleOpenViewModal}
          onDeleteShow={handleDeleteShow}
        />
      )}

      {showAddModal && (
        <AddShowModal
          selectedDay={selectedDay}
          brands={brands}
          newBrandId={newBrandId}
          setNewBrandId={setNewBrandId}
          newMatchesCount={newMatchesCount}
          setNewMatchesCount={setNewMatchesCount}
          onClose={() => setShowAddModal(false)}
          onCreate={handleCreateShow}
          onOpenCreateEvent={() => {
            setShowAddModal(false);
            setReturnToAddShowAfterEvent(true);
            setShowManageEventsModal(true);
          }}
        />
      )}

      {showManageEventsModal && (
        <ManageEventsModal
          customEvents={customEvents}
          closeAfterCreate={returnToAddShowAfterEvent}
          onClose={() => {
            setShowManageEventsModal(false);
            if (returnToAddShowAfterEvent) {
              setReturnToAddShowAfterEvent(false);
              setShowAddModal(true);
            }
          }}
          onCreateEvent={handleCreateEvent}
          onUpdateEvent={handleUpdateEvent}
          onDeleteEvent={handleDeleteEvent}
        />
      )}

      {showBookingModal && activeShow && (
        <BookingModal
          activeShow={activeShow}
          matchesData={matchesData}
          segmentsData={segmentsData}
          cardOrder={cardOrder}
          wrestlers={wrestlers}
          onClose={() => setShowBookingModal(false)}
          onSave={handleSaveBooking}
          onAddCard={handleAddCard}
          onMoveCard={handleMoveCard}
          onRemoveMatch={handleRemoveMatch}
          onMatchChange={handleMatchChange}
          onTeamWrestlerSelect={handleTeamWrestlerSelect}
          onAddManager={handleAddManager}
          onManagerChange={handleManagerChange}
          onRemoveManager={handleRemoveManager}
          onMatchWinnerChange={handleMatchWinnerChange}
          onRemoveSegment={handleRemoveSegment}
          onSegmentChange={handleSegmentChange}
          onSegmentWrestlerSelect={handleSegmentWrestlerSelect}
          onAddWrestlerToSegment={handleAddWrestlerToSegment}
        />
      )}

      {showViewModal && activeShow && (
        <ViewCardModal
          activeShow={activeShow}
          matchesData={matchesData}
          segmentsData={segmentsData}
          cardOrder={cardOrder}
          wrestlers={wrestlers}
          onClose={() => setShowViewModal(false)}
          onEdit={() => handleOpenEditModal(activeShow)}
          onQuickWinnerChange={handleQuickWinnerChange}
          onToggleShowCompleted={handleToggleShowCompleted}
          updatingStatus={updatingShowStatus}
        />
      )}
    </>
  );
}
