import { useCallback, useEffect, useMemo, useState } from "react";
import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import { useAuth } from "../../context/useAuth.js";
import { supabase } from "../../lib/supabaseClient.js";
import {
  calculateUniverseReignDays,
  compareUniverseDates,
  formatUniverseDateDisplay,
} from "../../lib/universeDate.js";
import UniverseDatePicker from "./UniverseDatePicker.jsx";
import styles from "./champion.module.css";

function formatDaysLabel(days) {
  if (days === null || days === undefined) return "—";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export default function ChampionHistoryModal({
  title,
  currentUniverseDate,
  onClose,
  onHistoryChanged,
}) {
  const { user } = useAuth();
  const [reigns, setReigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [championName, setChampionName] = useState("");
  const [wonDate, setWonDate] = useState(currentUniverseDate);
  const [isCurrentReign, setIsCurrentReign] = useState(false);
  const [lostDate, setLostDate] = useState(currentUniverseDate);
  const [saving, setSaving] = useState(false);

  const fetchReigns = useCallback(async () => {
    if (!user || !title) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase
        .from("championship_reigns")
        .select("*")
        .eq("user_id", user.id)
        .eq("championship_id", String(title.id))
        .order("won_date", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) throw error;
      setReigns(data || []);
    } catch (error) {
      console.error("Failed to load championship history:", error);
      setErrorMessage(
        "Could not load championship history. Make sure the latest Supabase migration has been applied.",
      );
    } finally {
      setLoading(false);
    }
  }, [title, user]);

  useEffect(() => {
    fetchReigns();
  }, [fetchReigns]);

  const enrichedReigns = useMemo(() => {
    return reigns
      .map((reign, index) => {
        const endDate = reign.lost_date || currentUniverseDate;
        const canCalculate =
          Boolean(reign.lost_date) ||
          compareUniverseDates(endDate, reign.won_date) >= 0;
        const durationDays = canCalculate
          ? calculateUniverseReignDays(reign.won_date, endDate)
          : null;

        return {
          ...reign,
          reignNumber: index + 1,
          durationDays,
        };
      })
      .reverse();
  }, [reigns, currentUniverseDate]);

  const longestReign = useMemo(() => {
    return enrichedReigns.reduce((best, reign) => {
      if (reign.durationDays === null) return best;
      if (!best || reign.durationDays > best.durationDays) return reign;
      return best;
    }, null);
  }, [enrichedReigns]);

  const handleAddReign = async (event) => {
    event.preventDefault();
    if (!user || !title) return;

    const trimmedName = championName.trim();
    if (!trimmedName) {
      setErrorMessage("Enter a champion name.");
      return;
    }

    if (!isCurrentReign && compareUniverseDates(lostDate, wonDate) < 0) {
      setErrorMessage("Lost date cannot be earlier than won date.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    try {
      const { error } = await supabase.from("championship_reigns").insert({
        user_id: user.id,
        championship_id: String(title.id),
        champion_id: null,
        tag_champion_id: null,
        champion_name: trimmedName,
        champion_type: title.champion_type || "singles",
        won_date: wonDate,
        lost_date: isCurrentReign ? null : lostDate,
      });

      if (error) throw error;

      setChampionName("");
      setIsCurrentReign(false);
      setShowAddForm(false);
      await fetchReigns();
      onHistoryChanged?.();
    } catch (error) {
      console.error("Failed to record reign:", error);
      setErrorMessage("Could not save reign record.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReign = async (reignId) => {
    if (!user) return;
    if (!window.confirm("Delete this reign from the title history?")) return;

    const { error } = await supabase
      .from("championship_reigns")
      .delete()
      .eq("id", reignId)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to delete reign:", error);
      setErrorMessage("Could not delete this reign.");
      return;
    }

    await fetchReigns();
    onHistoryChanged?.();
  };

  if (!title) return null;

  return (
    <AccessibleDialog
      overlayClassName={styles.titleModalOverlay}
      contentClassName={styles.historyModal}
      titleId="champion-history-title"
      onClose={onClose}
    >
      <div className={styles.historyHeader}>
        <div>
          <h3 id="champion-history-title">Title History</h3>
          <p className={styles.changeModalSubtitle}>{title.title_name}</p>
        </div>
        <button
          type="button"
          className={styles.addTitleButton}
          onClick={() => setShowAddForm((open) => !open)}
        >
          {showAddForm ? "Hide form" : "+ Record reign"}
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className={styles.modalError}>
          {errorMessage}
        </p>
      )}

      {showAddForm && (
        <form onSubmit={handleAddReign} className={styles.historyForm}>
          <label className={styles.changeModalLabel} htmlFor="reign-champion-name">
            Champion name
          </label>
          <input
            id="reign-champion-name"
            type="text"
            required
            placeholder="e.g. Cody Rhodes"
            value={championName}
            onChange={(event) => setChampionName(event.target.value)}
            className={styles.historyInput}
          />

          <UniverseDatePicker
            idPrefix="reign-won"
            label="Date won"
            value={wonDate}
            onChange={setWonDate}
          />

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={isCurrentReign}
              onChange={(event) => setIsCurrentReign(event.target.checked)}
            />
            Current active reign (no lost date yet)
          </label>

          {!isCurrentReign && (
            <UniverseDatePicker
              idPrefix="reign-lost"
              label="Date lost"
              value={lostDate}
              onChange={setLostDate}
            />
          )}

          <div className={styles.changeModalActions}>
            <button
              type="button"
              className={styles.changeCancelButton}
              onClick={() => setShowAddForm(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.changeSubmitButton}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save reign"}
            </button>
          </div>
        </form>
      )}

      {enrichedReigns.length > 0 && (
        <div className={styles.historyStats}>
          <span>
            <strong>Total reigns:</strong> {enrichedReigns.length}
          </span>
          {longestReign && (
            <span>
              <strong>Longest reign:</strong> {longestReign.champion_name} (
              {formatDaysLabel(longestReign.durationDays)})
            </span>
          )}
        </div>
      )}

      {loading ? (
        <p>Loading history...</p>
      ) : enrichedReigns.length === 0 ? (
        <p className={styles.historyEmpty}>
          No championship reigns recorded yet. Change a champion or click{" "}
          <strong>+ Record reign</strong> to start tracking title history.
        </p>
      ) : (
        <ol className={styles.reignsList}>
          {enrichedReigns.map((reign) => (
            <li key={reign.id} className={styles.reignItem}>
              <div className={styles.reignMain}>
                <div className={styles.reignTitleRow}>
                  <span className={styles.reignNumber}>
                    #{reign.reignNumber}
                  </span>
                  <strong>{reign.champion_name}</strong>
                  {!reign.lost_date && (
                    <span className={styles.currentBadge}>Current</span>
                  )}
                </div>
                <p className={styles.reignDates}>
                  {formatUniverseDateDisplay(reign.won_date)} →{" "}
                  {reign.lost_date
                    ? formatUniverseDateDisplay(reign.lost_date)
                    : "Present"}
                </p>
              </div>

              <div className={styles.reignMeta}>
                <span className={styles.reignDays}>
                  {reign.durationDays !== null
                    ? formatDaysLabel(reign.durationDays)
                    : "Active"}
                </span>
                <button
                  type="button"
                  className={styles.deleteReignButton}
                  aria-label={`Delete reign #${reign.reignNumber} by ${reign.champion_name}`}
                  onClick={() => handleDeleteReign(reign.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className={styles.changeModalActions}>
        <button
          type="button"
          onClick={onClose}
          className={styles.changeCancelButton}
        >
          Close
        </button>
      </div>
    </AccessibleDialog>
  );
}
