import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import { TEAM_KEYS } from "./calendarHelpers.js";
import styles from "./CalendarModal.module.css";

export default function ViewCardModal({
  activeShow,
  matchesData = [],
  segmentsData = [],
  cardOrder = [],
  wrestlers = [],
  onClose,
  onEdit,
}) {
  const getWrestlerName = (wrestlerId) => {
    if (!wrestlerId) return "";
    const match = wrestlers.find(
      (item) => String(item.id) === String(wrestlerId),
    );
    return match ? match.name : "Unknown";
  };

  const renderMatchParticipants = (match) => {
    const type = match.match_type || "1v1";

    if (type.startsWith("rumble_") || match.participants?.length > 0) {
      const entries = match.participants || match.wrestler_ids || [];
      return (
        <div>
          <strong>Entries:</strong>
          <ol className={styles.entriesList}>
            {entries.map((wrestlerId, index) => (
              <li key={index}>{getWrestlerName(wrestlerId) || "Empty"}</li>
            ))}
          </ol>
        </div>
      );
    }

    const activeTeams = TEAM_KEYS.map((key) => {
      const teamMembers = match[key] || [];
      const names = teamMembers.map(getWrestlerName).filter(Boolean);
      return names.length > 0 ? names.join(" & ") : null;
    }).filter(Boolean);

    if (activeTeams.length > 0) {
      return <span>{activeTeams.join(" vs ")}</span>;
    }

    if (match.wrestler_ids?.length >= 2) {
      return (
        <span>
          {getWrestlerName(match.wrestler_ids[0])} vs{" "}
          {getWrestlerName(match.wrestler_ids[1])}
        </span>
      );
    }

    return <em>No wrestlers assigned</em>;
  };

  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="show-card-title"
      onClose={onClose}
    >
      <h3 id="show-card-title" className={styles.centeredHeading}>
        {activeShow?.events?.event_name || "Show card"}
      </h3>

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
                    .map(getWrestlerName)
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          );
        })
      )}

      <div className={`${styles.modalActions} ${styles.modalFooterActions}`}>
        {onEdit && (
          <button type="button" onClick={onEdit}>
            Edit card
          </button>
        )}
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </AccessibleDialog>
  );
}
