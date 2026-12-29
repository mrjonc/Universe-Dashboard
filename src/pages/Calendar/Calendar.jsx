import { useCallback, useEffect, useState } from "react";
import { TiPlus } from "react-icons/ti";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import LoadingSpinner from "../../components/LoadingSpinner.jsx";
import { useAuth } from "../../context/useAuth.js";
import { supabase } from "../../lib/supabaseClient.js";
import AddShowModal from "./AddShowModal.jsx";
import BookingModal from "./BookingModal.jsx";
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
      ...mapWrestlersToTeams(matchType, match.wrestler_ids || []),
    };
  });
}

async function fetchShowCard(showId) {
  const [matchesRes, segmentsRes] = await Promise.all([
    supabase
      .from("matches")
      .select("*")
      .eq("show_id", showId)
      .order("match_number", { ascending: true }),
    supabase
      .from("segments")
      .select("*")
      .eq("show_id", showId)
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

  const [currentMonthIndex, setCurrentMonthIndex] = useState(0);
  const [currentYear, setCurrentYear] = useState(2026);
  const [selectedDay, setSelectedDay] = useState(null);

  const [shows, setShows] = useState([]);
  const [brands, setBrands] = useState([]);
  const [wrestlers, setWrestlers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [activeShow, setActiveShow] = useState(null);

  const [newBrandId, setNewBrandId] = useState("");
  const [newMatchesCount, setNewMatchesCount] = useState(3);

  const [matchesData, setMatchesData] = useState([]);
  const [segmentsData, setSegmentsData] = useState([]);
  const [cardOrder, setCardOrder] = useState([]);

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
        supabase.from("events").select("*"),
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

  const prevMonth = () => {
    if (currentMonthIndex > 0) {
      setCurrentMonthIndex((month) => month - 1);
    } else {
      setCurrentMonthIndex(MONTHS.length - 1);
      setCurrentYear((year) => year - 1);
    }
    setSelectedDay(null);
  };

  const nextMonth = () => {
    if (currentMonthIndex < MONTHS.length - 1) {
      setCurrentMonthIndex((month) => month + 1);
    } else {
      setCurrentMonthIndex(0);
      setCurrentYear((year) => year + 1);
    }
    setSelectedDay(null);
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

    let nextMatches = createDefaultMatches(show.matches_count);
    let nextSegments = [createEmptySegment(1, "Open Promo")];

    if (show.is_booked) {
      try {
        const { matches, segments } = await fetchShowCard(show.id);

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
      current.map((match, matchIndex) =>
        matchIndex === index ? { ...match, [field]: value } : match,
      ),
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
        return { ...match, [teamKey]: teamArray };
      }),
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
    if (!activeShow) return;

    const [matchesOrderCheck, segmentsOrderCheck] = await Promise.all([
      supabase.from("matches").select("card_order").limit(0),
      supabase.from("segments").select("card_order").limit(0),
    ]);
    const schemaError = matchesOrderCheck.error || segmentsOrderCheck.error;
    if (schemaError) {
      console.error("Could not verify show-card order support:", schemaError);
      alert(
        `Could not save this card's order: ${schemaError.message}. Apply the show-card ordering migration in Supabase and try again.`,
      );
      return;
    }

    if (activeShow.is_booked) {
      const [matchesDelete, segmentsDelete] = await Promise.all([
        supabase.from("matches").delete().eq("show_id", activeShow.id),
        supabase.from("segments").delete().eq("show_id", activeShow.id),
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

        const allWrestlerIds =
          match.participants ||
          TEAM_KEYS.flatMap((teamKey) => match[teamKey] || []);

        matchesPayload.push({
          show_id: activeShow.id,
          match_number: ++matchNumber,
          card_order: cardIndex + 1,
          stipulation: match.stipulation || "",
          match_type: match.match_type || "1v1",
          wrestler_ids: allWrestlerIds.filter(Boolean),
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
      .eq("id", activeShow.id);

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
    setActiveShow(show);

    try {
      const { matches, segments } = await fetchShowCard(show.id);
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
          <h1 id="calendar-title" aria-live="polite">
            {MONTHS[currentMonthIndex]} {currentYear}
          </h1>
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
            const dayShow = shows.find((show) => show.date === dateKey);

            return (
              <div
                key={dayNumber}
                className={`${styles.dayCell} ${dayShow ? styles.hasShow : ""} ${
                  isSelected ? styles.selected : ""
                }`}
                role="group"
                aria-label={`Day ${dayNumber} of ${MONTHS[currentMonthIndex]}${dayShow ? ", show scheduled" : ""}`}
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
                  {dayShow && (
                    <button
                      type="button"
                      className={styles.deleteCardBtn}
                      aria-label={`Delete show on day ${dayNumber}`}
                      onClick={() => handleDeleteShow(dayShow.id)}
                    >
                      ×
                    </button>
                  )}
                </div>

                {dayShow ? (
                  <div className={styles.showContent}>
                    {dayShow.events?.image_url && (
                      <img
                        src={dayShow.events.image_url}
                        alt={
                          dayShow.events.event_name ||
                          dayShow.events.name ||
                          "Event"
                        }
                        className={styles.brandIcon}
                      />
                    )}

                    <small
                      className={styles.matchesCount}
                      aria-label={`${dayShow.matches_count} matches`}
                    >
                      {dayShow.matches_count}{" "}
                      <span className={styles.matchesLabel}>MATCHES</span>
                    </small>

                    {dayShow.is_booked ? (
                      <div className={styles.actionGroup}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => handleOpenViewModal(dayShow)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.editBtn}`}
                          onClick={() => handleOpenBookingModal(dayShow)}
                        >
                          Edit
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => handleOpenBookingModal(dayShow)}
                      >
                        Book
                      </button>
                    )}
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
              {selectedDay} {MONTHS[currentMonthIndex]}
            </strong>
          </div>
        )}
      </section>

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
        />
      )}
    </>
  );
}
