import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import styles from "./CalendarModal.module.css";

export default function DayShowsModal({
  dayNumber,
  monthName,
  year,
  shows = [],
  onClose,
  onAddShow,
  onOpenBooking,
  onOpenView,
  onDeleteShow,
}) {
  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="day-shows-title"
      onClose={onClose}
    >
      <h3 id="day-shows-title">
        Shows — {dayNumber} {monthName} {year}
      </h3>

      {shows.length === 0 ? (
        <p>No shows scheduled for this day.</p>
      ) : (
        <div className={styles.dayShowsList}>
          {shows.map((show) => {
            const eventName =
              show.events?.event_name || show.events?.name || "Show";
            const statusLabel = show.is_completed
              ? "Completed"
              : show.is_booked
                ? "Booked"
                : "Not booked";

            return (
              <div key={show.id} className={styles.dayShowCard}>
                <div className={styles.dayShowInfo}>
                  {show.events?.image_url && (
                    <img
                      src={show.events.image_url}
                      alt={eventName}
                      className={styles.dayShowLogo}
                    />
                  )}
                  <div>
                    <strong>{eventName}</strong>
                    <div className={styles.dayShowMeta}>
                      <span>{show.matches_count} matches</span>
                      <span
                        className={`${styles.statusBadge} ${
                          show.is_completed
                            ? styles.statusCompleted
                            : show.is_booked
                              ? styles.statusBooked
                              : styles.statusPending
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.dayShowActions}>
                  {show.is_booked ? (
                    <>
                      <button
                        type="button"
                        className={styles.btnView}
                        onClick={() => onOpenView(show)}
                      >
                        View card
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryActionBtn}
                        onClick={() => onOpenBooking(show)}
                      >
                        Edit card
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      onClick={() => onOpenBooking(show)}
                    >
                      Book card
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.controlDeleteBtn}
                    aria-label={`Delete ${eventName}`}
                    onClick={() => onDeleteShow(show.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div
        className={`${styles.modalActions} ${styles.modalFooterActions} ${styles.splitFooter}`}
      >
        <button type="button" onClick={onClose} className={styles.btnCancel}>
          Close
        </button>
        <button type="button" onClick={onAddShow} className={styles.btnPrimary}>
          {shows.length > 0 ? "+ Add another show" : "+ Add show"}
        </button>
      </div>
    </AccessibleDialog>
  );
}
