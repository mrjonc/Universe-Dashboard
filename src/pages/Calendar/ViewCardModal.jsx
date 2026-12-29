import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import {
  getCurrentWinnerSelectValue,
  getManagerDisplayName,
  getMatchWinnerOptions,
  getMatchWinnerSummary,
  getWrestlerNameById,
  TEAM_KEYS,
} from "./calendarHelpers.js";
import styles from "./CalendarModal.module.css";

export default function ViewCardModal({
  activeShow,
  matchesData = [],
  segmentsData = [],
  cardOrder = [],
  wrestlers = [],
  onClose,
  onEdit,
  onQuickWinnerChange,
  onToggleShowCompleted,
  updatingStatus = false,
}) {
  const renderMatchParticipants = (match) => {
    const type = match.match_type || "1v1";

    if (type.startsWith("rumble_") || match.participants?.length > 0) {
      const entries = match.participants || match.wrestler_ids || [];
      return (
        <div>
          <strong>Entries:</strong>
          <ol className={styles.entriesList}>
            {entries.map((wrestlerId, index) => (
              <li key={index}>
                {getWrestlerNameById(wrestlerId, wrestlers) || "Empty"}
              </li>
            ))}
          </ol>
        </div>
      );
    }

    const activeTeams = TEAM_KEYS.map((key) => {
      const teamMembers = match[key] || [];
      const names = teamMembers
        .map((id) => getWrestlerNameById(id, wrestlers))
        .filter(Boolean);

      if (names.length === 0) return null;

      const managerNames = (match.managers?.[key] || [])
        .map((manager) => getManagerDisplayName(manager, wrestlers))
        .filter(Boolean);

      const managerLabel =
        managerNames.length > 0 ? ` (w/ ${managerNames.join(", ")})` : "";

      return `${names.join(" & ")}${managerLabel}`;
    }).filter(Boolean);

    if (activeTeams.length > 0) {
      return <span>{activeTeams.join(" vs ")}</span>;
    }

    if (match.wrestler_ids?.length >= 2) {
      return (
        <span>
          {getWrestlerNameById(match.wrestler_ids[0], wrestlers)} vs{" "}
          {getWrestlerNameById(match.wrestler_ids[1], wrestlers)}
        </span>
      );
    }

    return <em>No wrestlers assigned</em>;
  };

  const isCompleted = Boolean(activeShow?.is_completed);

  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="show-card-title"
      onClose={onClose}
    >
      <div className={styles.viewHeader}>
        <h3 id="show-card-title" className={styles.centeredHeading}>
          {activeShow?.events?.event_name ||
            activeShow?.events?.name ||
            "Show card"}
        </h3>
        <span
          className={`${styles.statusBadge} ${
            isCompleted ? styles.statusCompleted : styles.statusBooked
          }`}
        >
          {isCompleted ? "Completed" : "Booked"}
        </span>
      </div>

      <h4 className={styles.centeredHeading}>SHOW CARD</h4>
      {cardOrder.length === 0 ? (
        <p>No matches or segments scheduled.</p>
      ) : (
        cardOrder.map((card, orderIndex) => {
          const itemNumber = cardOrder
            .slice(0, orderIndex + 1)
            .filter((item) => item.type === card.type).length;

          if (card.type === "match") {
            const match = matchesData[card.index];
            if (!match) return null;

            const winnerSummary = getMatchWinnerSummary(match, wrestlers);
            const winnerOptions = getMatchWinnerOptions(match, wrestlers);

            return (
              <div key={`match-${card.index}`} className={styles.matchBox}>
                <h5>
                  Match {itemNumber} ({match.match_type || "1v1"})
                </h5>
                {match.stipulation && (
                  <p>
                    <strong>Stipulation:</strong> {match.stipulation}
                  </p>
                )}
                <div>{renderMatchParticipants(match)}</div>

                {winnerSummary && (
                  <p className={styles.winnerBanner}>
                    <strong>
                      {match.winner_team === "draw" ||
                      match.winner_team === "no_contest"
                        ? "Result:"
                        : "Winner:"}
                    </strong>{" "}
                    {winnerSummary}
                  </p>
                )}

                {onQuickWinnerChange && match.id && (
                  <div className={styles.quickWinnerRow}>
                    <label htmlFor={`view-match-${card.index}-winner`}>
                      Set winner:
                    </label>
                    <select
                      id={`view-match-${card.index}-winner`}
                      value={getCurrentWinnerSelectValue(match)}
                      onChange={(event) =>
                        onQuickWinnerChange(card.index, event.target.value)
                      }
                    >
                      <option value="">-- Not decided yet --</option>
                      {winnerOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          }

          const segment = segmentsData[card.index];
          if (!segment) return null;
          const segmentWrestlers =
            segment.selected_wrestlers || segment.wrestler_ids || [];

          return (
            <div key={`segment-${card.index}`} className={styles.matchBox}>
              <h5>{segment.title || `Segment ${itemNumber}`}</h5>
              {segment.description && <p>{segment.description}</p>}
              {segmentWrestlers.length > 0 && (
                <p>
                  <strong>Participants:</strong>{" "}
                  {segmentWrestlers
                    .map((id) => getWrestlerNameById(id, wrestlers))
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          );
        })
      )}

      <div
        className={`${styles.modalActions} ${styles.modalFooterActions} ${styles.stickyFooter} ${styles.splitFooter}`}
      >
        <button type="button" onClick={onClose} className={styles.btnCancel}>
          Close
        </button>
        <div className={styles.footerRightGroup}>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className={styles.secondaryActionBtn}
            >
              Edit card
            </button>
          )}
          {onToggleShowCompleted && (
            <button
              type="button"
              disabled={updatingStatus}
              className={isCompleted ? styles.btnReopen : styles.btnFinish}
              onClick={() => onToggleShowCompleted(activeShow, !isCompleted)}
            >
              {updatingStatus
                ? "Saving..."
                : isCompleted
                  ? "Reopen show"
                  : "Finish show"}
            </button>
          )}
        </div>
      </div>
    </AccessibleDialog>
  );
}
