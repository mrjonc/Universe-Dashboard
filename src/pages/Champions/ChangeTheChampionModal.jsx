import { useEffect, useMemo, useState } from "react";
import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import { useAuth } from "../../context/useAuth.js";
import { supabase } from "../../lib/supabaseClient.js";
import { compareUniverseDates } from "../../lib/universeDate.js";
import UniverseDatePicker from "./UniverseDatePicker.jsx";
import styles from "./champion.module.css";

export default function ChangeTheChampionModal({
  title,
  defaultDate,
  onClose,
  onSuccess,
}) {
  const { user } = useAuth();
  const [selectedChampionId, setSelectedChampionId] = useState("");
  const [wonDate, setWonDate] = useState(defaultDate);
  const [optionsList, setOptionsList] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setWonDate(defaultDate);
  }, [defaultDate]);

  useEffect(() => {
    async function fetchOptions() {
      if (!title) {
        setLoadingOptions(false);
        return;
      }

      try {
        setLoadingOptions(true);
        setErrorMessage("");
        const tableToFetch =
          title.champion_type === "tagteam" ? "tag_teams" : "superstars";

        const { data, error } = await supabase
          .from(tableToFetch)
          .select("id, name");

        if (error) throw error;
        setOptionsList(data || []);
      } catch (error) {
        console.error("Failed to load champion options:", error.message);
        setErrorMessage("Could not load champion options.");
      } finally {
        setLoadingOptions(false);
      }
    }

    fetchOptions();
  }, [title]);

  const sortedOptions = useMemo(
    () => [...optionsList].sort((a, b) => a.name.localeCompare(b.name)),
    [optionsList],
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedChampionId || !title || !user) return;

    const selectedOption = optionsList.find(
      (item) => String(item.id) === String(selectedChampionId),
    );
    if (!selectedOption) return;

    setSaving(true);
    setErrorMessage("");
    try {
      const isTag = title.champion_type === "tagteam";
      const championshipId = String(title.id);

      const { data: activeReigns, error: activeReignsError } = await supabase
        .from("championship_reigns")
        .select("id, won_date")
        .eq("user_id", user.id)
        .eq("championship_id", championshipId)
        .is("lost_date", null);

      if (!activeReignsError && activeReigns?.length > 0) {
        const invalidReign = activeReigns.find(
          (reign) => compareUniverseDates(wonDate, reign.won_date) < 0,
        );
        if (invalidReign) {
          setErrorMessage(
            `The title change date cannot be earlier than the current reign's start date (${invalidReign.won_date}).`,
          );
          setSaving(false);
          return;
        }
      }

      const { error } = await supabase.from("user_championships").upsert(
        {
          user_id: user.id,
          championship_id: title.id,
          champion_id: isTag ? null : selectedChampionId,
          tag_champion_id: isTag ? selectedChampionId : null,
        },
        { onConflict: "user_id, championship_id" },
      );
      if (error) throw error;

      if (!activeReignsError) {
        if (activeReigns?.length > 0) {
          const { error: closeError } = await supabase
            .from("championship_reigns")
            .update({ lost_date: wonDate })
            .eq("user_id", user.id)
            .eq("championship_id", championshipId)
            .is("lost_date", null);

          if (closeError) throw closeError;
        }

        const { error: insertReignError } = await supabase
          .from("championship_reigns")
          .insert({
            user_id: user.id,
            championship_id: championshipId,
            champion_id: isTag ? null : String(selectedChampionId),
            tag_champion_id: isTag ? String(selectedChampionId) : null,
            champion_name: selectedOption.name,
            champion_type: isTag ? "tagteam" : "singles",
            won_date: wonDate,
            lost_date: null,
          });

        if (insertReignError) throw insertReignError;
      }

      onSuccess();
      onClose();
    } catch (error) {
      console.error("Failed to change champion:", error);
      setErrorMessage("Could not update the champion.");
    } finally {
      setSaving(false);
    }
  };

  if (!title) return null;

  return (
    <AccessibleDialog
      overlayClassName={styles.titleModalOverlay}
      contentClassName={styles.changeModal}
      titleId="change-champion-title"
      onClose={onClose}
    >
      <h3 id="change-champion-title">Change champion</h3>
      <p className={styles.changeModalSubtitle}>{title.title_name}</p>

      {errorMessage && (
        <p role="alert" className={styles.modalError}>
          {errorMessage}
        </p>
      )}
      {loadingOptions ? (
        <p>Loading options...</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label className={styles.changeModalLabel} htmlFor="new-champion">
            Select the new champion:
          </label>

          <select
            id="new-champion"
            value={selectedChampionId}
            onChange={(event) => setSelectedChampionId(event.target.value)}
            required
            className={styles.changeModalSelect}
          >
            <option value="">-- Select a champion --</option>
            {sortedOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <UniverseDatePicker
            idPrefix="champion-won-date"
            label="Date won (Universe calendar)"
            value={wonDate}
            onChange={setWonDate}
          />

          <div className={styles.changeModalActions}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={styles.changeCancelButton}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !optionsList.length}
              className={styles.changeSubmitButton}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      )}
    </AccessibleDialog>
  );
}
