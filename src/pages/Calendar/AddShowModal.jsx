import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import styles from "./CalendarModal.module.css";

export default function AddShowModal({
  selectedDay,
  brands = [],
  newBrandId,
  setNewBrandId,
  newMatchesCount,
  setNewMatchesCount,
  onClose,
  onCreate,
  onOpenCreateEvent,
}) {
  const selectedBrandId = newBrandId || brands[0]?.id || null;

  const handleCreate = (event) => {
    event.preventDefault();
    if (!selectedBrandId || Number(newMatchesCount) < 1) return;

    onCreate({
      brandId: selectedBrandId,
      matchesCount: Number(newMatchesCount),
      day: selectedDay,
    });
  };

  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="add-show-title"
      onClose={onClose}
    >
      <h3 id="add-show-title">Add a show — day {selectedDay}</h3>

      <form onSubmit={handleCreate}>
        <div className={styles.fieldHeaderRow}>
          <label htmlFor="show-event">Event:</label>
          {onOpenCreateEvent && (
            <button
              type="button"
              className={styles.inlineLinkBtn}
              onClick={onOpenCreateEvent}
            >
              + Create new event
            </button>
          )}
        </div>

        <select
          id="show-event"
          value={selectedBrandId || ""}
          onChange={(event) => setNewBrandId(event.target.value)}
          required
          disabled={brands.length === 0}
        >
          {brands.length === 0 && (
            <option value="">No events available</option>
          )}
          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.event_name || brand.name || `Event ${brand.id}`}
            </option>
          ))}
        </select>

        <label htmlFor="show-matches">Number of matches:</label>
        <input
          id="show-matches"
          type="number"
          min="1"
          step="1"
          required
          value={newMatchesCount}
          onChange={(event) => setNewMatchesCount(event.target.value)}
        />

        <div className={styles.modalActions}>
          <button type="button" onClick={onClose} className={styles.btnCancel}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedBrandId}
            className={styles.btnPrimary}
          >
            Create show
          </button>
        </div>
      </form>
    </AccessibleDialog>
  );
}
