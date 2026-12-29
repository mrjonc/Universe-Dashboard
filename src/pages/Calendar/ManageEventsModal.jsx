import { useState } from "react";
import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import styles from "./CalendarModal.module.css";

export default function ManageEventsModal({
  customEvents = [],
  onClose,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  closeAfterCreate = false,
}) {
  const [editingEventId, setEditingEventId] = useState(null);
  const [eventName, setEventName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const resetForm = () => {
    setEditingEventId(null);
    setEventName("");
    setImageUrl("");
    setErrorMessage("");
  };

  const handleStartEdit = (eventItem) => {
    setEditingEventId(eventItem.id);
    setEventName(eventItem.event_name || eventItem.name || "");
    setImageUrl(eventItem.image_url || "");
    setErrorMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedName = eventName.trim();
    if (!trimmedName) {
      setErrorMessage("Enter an event name.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    try {
      const payload = {
        event_name: trimmedName,
        image_url: imageUrl.trim() || null,
      };

      if (editingEventId) {
        await onUpdateEvent(editingEventId, payload);
        resetForm();
      } else {
        await onCreateEvent(payload);
        resetForm();
        if (closeAfterCreate) {
          onClose();
        }
      }
    } catch (error) {
      console.error("Failed to save custom event:", error);
      setErrorMessage(
        error.message ||
          "Could not save event. Make sure the latest Supabase migration has been applied.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eventItem) => {
    const label = eventItem.event_name || eventItem.name || "this event";
    if (!window.confirm(`Delete "${label}"?`)) return;

    setErrorMessage("");
    try {
      await onDeleteEvent(eventItem.id);
      if (editingEventId === eventItem.id) {
        resetForm();
      }
    } catch (error) {
      console.error("Failed to delete custom event:", error);
      setErrorMessage(
        error.message ||
          "Could not delete this event. Remove scheduled shows using it first.",
      );
    }
  };

  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="manage-events-title"
      onClose={onClose}
    >
      <h3 id="manage-events-title">
        {editingEventId ? "Edit custom event" : "Create custom event"}
      </h3>

      {errorMessage && (
        <p role="alert" className={styles.modalError}>
          {errorMessage}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <label htmlFor="custom-event-name">Event name</label>
        <input
          id="custom-event-name"
          type="text"
          required
          maxLength={120}
          placeholder="e.g. ECW One Night Stand, SummerSlam..."
          value={eventName}
          onChange={(event) => setEventName(event.target.value)}
        />

        <label htmlFor="custom-event-image">Logo / Image URL (optional)</label>
        <input
          id="custom-event-image"
          type="url"
          inputMode="url"
          placeholder="https://..."
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
        />

        {imageUrl.trim() && (
          <div className={styles.eventPreview}>
            <img src={imageUrl.trim()} alt="Event logo preview" />
          </div>
        )}

        <div className={styles.modalActions}>
          {editingEventId ? (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className={styles.btnCancel}
            >
              Cancel edit
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={styles.btnCancel}
            >
              Close
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className={styles.btnPrimary}
          >
            {saving
              ? "Saving..."
              : editingEventId
                ? "Update event"
                : "Create event"}
          </button>
        </div>
      </form>

      {!closeAfterCreate && (
        <div className={styles.customEventsSection}>
          <h4>YOUR CUSTOM EVENTS ({customEvents.length})</h4>
          {customEvents.length === 0 ? (
            <p className={styles.customEventsEmpty}>
              You haven&apos;t created any custom events yet. Default events
              remain available in the show selector.
            </p>
          ) : (
            <div className={styles.customEventsList}>
              {customEvents.map((eventItem) => {
                const label =
                  eventItem.event_name || eventItem.name || `Event ${eventItem.id}`;
                return (
                  <div key={eventItem.id} className={styles.customEventRow}>
                    <div className={styles.customEventInfo}>
                      {eventItem.image_url && (
                        <img
                          src={eventItem.image_url}
                          alt={label}
                          className={styles.customEventLogo}
                        />
                      )}
                      <span>{label}</span>
                    </div>
                    <div className={styles.dayShowActions}>
                      <button
                        type="button"
                        className={styles.secondaryActionBtn}
                        onClick={() => handleStartEdit(eventItem)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={styles.controlDeleteBtn}
                        onClick={() => handleDelete(eventItem)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AccessibleDialog>
  );
}
