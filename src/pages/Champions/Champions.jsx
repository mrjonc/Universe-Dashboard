import { useCallback, useEffect, useState } from "react";
import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import LoadingSpinner from "../../components/LoadingSpinner.jsx";
import { useAuth } from "../../context/useAuth.js";
import { sortBrands } from "../../lib/rosterHelpers.js";
import { supabase } from "../../lib/supabaseClient.js";
import {
  calculateUniverseReignDays,
  compareUniverseDates,
  formatUniverseDate,
  formatUniverseDateDisplay,
  getSavedCalendarPosition,
} from "../../lib/universeDate.js";
import ChampionHistoryModal from "./ChampionHistoryModal.jsx";
import ChangeTheChampionModal from "./ChangeTheChampionModal.jsx";
import CreateChampionTitleModal from "./CreateChampionTitleModal.jsx";
import UniverseDatePicker from "./UniverseDatePicker.jsx";
import styles from "./champion.module.css";

function resolveCurrentUniverseDate(showsData = [], userId) {
  const saved = getSavedCalendarPosition(userId);
  const savedDate = formatUniverseDate(saved.year, saved.monthIndex, saved.day);

  const completedDates = showsData
    .filter((show) => show.is_completed && show.date)
    .map((show) => show.date);
  const allShowDates = showsData
    .filter((show) => show.date)
    .map((show) => show.date);

  const candidateDates =
    completedDates.length > 0 ? completedDates : allShowDates;

  if (candidateDates.length === 0) return savedDate;

  const latestShowDate = [...candidateDates].sort(compareUniverseDates).at(-1);
  return compareUniverseDates(savedDate, latestShowDate) > 0
    ? savedDate
    : latestShowDate;
}

export default function Champions() {
  const { user } = useAuth();
  const [titles, setTitles] = useState([]);
  const [brands, setBrands] = useState([]);
  const [activeReignsByTitle, setActiveReignsByTitle] = useState({});
  const [currentUniverseDate, setCurrentUniverseDate] = useState(() => {
    const saved = getSavedCalendarPosition(user?.id);
    return formatUniverseDate(saved.year, saved.monthIndex, saved.day);
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedTitleToEdit, setSelectedTitleToEdit] = useState(null);
  const [selectedTitleHistory, setSelectedTitleHistory] = useState(null);
  const [selectedTitleToVacate, setSelectedTitleToVacate] = useState(null);
  const [vacateDate, setVacateDate] = useState(currentUniverseDate);
  const [vacating, setVacating] = useState(false);
  const [vacateError, setVacateError] = useState("");
  const [selectedBrandToAddTitle, setSelectedBrandToAddTitle] = useState(null);

  const fetchChampionsData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setLoadError("");

      const [
        titlesRes,
        brandsRes,
        userChampsRes,
        superstarsRes,
        tagTeamsRes,
        showsRes,
        activeReignsRes,
      ] = await Promise.all([
        supabase
          .from("championships")
          .select(
            `*, brand:brands(id, name, image_url), champion:superstars(id, name, image_url), tag_champion:tag_teams(id, name, image_url)`,
          )
          .or(`user_id.is.null,user_id.eq.${user.id}`),
        supabase.from("brands").select("*"),
        supabase
          .from("user_championships")
          .select("*")
          .eq("user_id", user.id),
        supabase.from("superstars").select("id, name, image_url"),
        supabase.from("tag_teams").select("id, name, image_url"),
        supabase
          .from("shows")
          .select("date, is_completed")
          .eq("user_id", user.id),
        supabase
          .from("championship_reigns")
          .select("*")
          .eq("user_id", user.id)
          .is("lost_date", null),
      ]);

      const queryError = [
        titlesRes.error,
        brandsRes.error,
        userChampsRes.error,
        superstarsRes.error,
        tagTeamsRes.error,
      ].find(Boolean);
      if (queryError) throw queryError;

      const resolvedDate = resolveCurrentUniverseDate(
        showsRes.error ? [] : showsRes.data || [],
        user.id,
      );
      setCurrentUniverseDate(resolvedDate);

      if (!activeReignsRes.error && activeReignsRes.data) {
        const reignMap = {};
        activeReignsRes.data.forEach((reign) => {
          reignMap[String(reign.championship_id)] = reign;
        });
        setActiveReignsByTitle(reignMap);
      } else {
        setActiveReignsByTitle({});
      }

      let userChamps = userChampsRes.data || [];
      const allSuperstars = superstarsRes.data || [];
      const allTagTeams = tagTeamsRes.data || [];

      if (userChamps.length === 0 && titlesRes.data?.length > 0) {
        const initialInserts = titlesRes.data.map((title) => ({
          user_id: user.id,
          championship_id: title.id,
          champion_id: title.champion_id,
          tag_champion_id: title.tag_champion_id,
        }));

        const { data: insertedData, error: insertError } = await supabase
          .from("user_championships")
          .insert(initialInserts)
          .select();

        if (insertError) throw insertError;
        if (insertedData) userChamps = insertedData;
      }

      const combinedTitles = titlesRes.data.map((title) => {
        const userOverride = userChamps.find(
          (uc) => uc.championship_id === title.id,
        );

        const activeChampId = userOverride
          ? userOverride.champion_id
          : title.champion_id;
        const activeTagId = userOverride
          ? userOverride.tag_champion_id
          : title.tag_champion_id;

        return {
          ...title,
          active_champion_id: activeChampId,
          active_tag_champion_id: activeTagId,
          resolved_champion:
            allSuperstars.find((s) => s.id === activeChampId) || null,
          resolved_tag_champion:
            allTagTeams.find((t) => t.id === activeTagId) || null,
        };
      });

      setTitles(combinedTitles);
      setBrands(brandsRes.data || []);
    } catch (err) {
      console.error("Failed to load championships:", err);
      setLoadError("Could not load championships.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchChampionsData();
  }, [fetchChampionsData]);

  const handleOpenVacateModal = (title) => {
    setSelectedTitleToVacate(title);
    setVacateDate(currentUniverseDate);
    setVacateError("");
  };

  const handleConfirmVacateTitle = async (event) => {
    event.preventDefault();
    if (!user || !selectedTitleToVacate) return;

    const championshipId = String(selectedTitleToVacate.id);
    const activeReign = activeReignsByTitle[championshipId];

    if (
      activeReign &&
      compareUniverseDates(vacateDate, activeReign.won_date) < 0
    ) {
      setVacateError(
        `Vacate date cannot be earlier than the reign start date (${activeReign.won_date}).`,
      );
      return;
    }

    setVacating(true);
    setVacateError("");

    try {
      const { error } = await supabase.from("user_championships").upsert(
        {
          user_id: user.id,
          championship_id: selectedTitleToVacate.id,
          champion_id: null,
          tag_champion_id: null,
        },
        { onConflict: "user_id, championship_id" },
      );

      if (error) throw error;

      if (activeReign) {
        const { error: closeError } = await supabase
          .from("championship_reigns")
          .update({ lost_date: vacateDate })
          .eq("user_id", user.id)
          .eq("championship_id", championshipId)
          .is("lost_date", null);

        if (closeError) throw closeError;
      }

      setSelectedTitleToVacate(null);
      await fetchChampionsData();
    } catch (error) {
      console.error("Failed to vacate title:", error);
      setVacateError("Could not vacate this title.");
    } finally {
      setVacating(false);
    }
  };

  const handleCreateTitle = async (title) => {
    if (!user) throw new Error("You must be signed in to create a title.");

    const { error } = await supabase.from("championships").insert({
      ...title,
      user_id: user.id,
    });
    if (error) throw error;

    await fetchChampionsData();
  };

  const handleDeleteTitle = async (title) => {
    if (String(title.user_id) !== String(user?.id)) return;
    if (!window.confirm(`Delete "${title.title_name}"? This cannot be undone.`))
      return;

    setLoadError("");
    const { data: championOverrides, error: lookupError } = await supabase
      .from("user_championships")
      .select("*")
      .eq("championship_id", title.id)
      .eq("user_id", user.id);

    if (lookupError) {
      console.error("Failed to check championship assignments:", lookupError);
      setLoadError("Could not delete this title.");
      return;
    }

    if (championOverrides?.length) {
      const { error } = await supabase
        .from("user_championships")
        .delete()
        .eq("championship_id", title.id)
        .eq("user_id", user.id);
      if (error) {
        console.error("Failed to remove title assignment:", error);
        setLoadError("Could not delete this title.");
        return;
      }
    }

    await supabase
      .from("championship_reigns")
      .delete()
      .eq("championship_id", String(title.id))
      .eq("user_id", user.id);

    const { error: deleteError } = await supabase
      .from("championships")
      .delete()
      .eq("id", title.id)
      .eq("user_id", user.id);

    if (deleteError) {
      console.error("Failed to delete championship:", deleteError);
      if (championOverrides?.length) {
        const { error: restoreError } = await supabase
          .from("user_championships")
          .upsert(championOverrides);
        if (restoreError) {
          console.error("Failed to restore title assignment:", restoreError);
        }
      }
      setLoadError("Could not delete this title.");
      return;
    }

    await fetchChampionsData();
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const sortedBrands = sortBrands(brands);
  const brandIds = new Set(sortedBrands.map((brand) => brand.id));
  const interbrandTitles = titles.filter(
    (title) =>
      !title.brand_id ||
      !title.brand?.id ||
      !brandIds.has(title.brand_id || title.brand?.id),
  );

  const renderTitleCard = (title) => {
    const isTag = title.champion_type === "tagteam";
    const currentChampion = isTag
      ? title.resolved_tag_champion
      : title.resolved_champion;
    const activeReign = activeReignsByTitle[String(title.id)];
    const activeDays =
      activeReign &&
      compareUniverseDates(currentUniverseDate, activeReign.won_date) >= 0
        ? calculateUniverseReignDays(activeReign.won_date, currentUniverseDate)
        : null;

    return (
      <div key={title.id} className={styles.card}>
        <div className={styles.cardContent}>
          <div className={styles.titleImageContainer}>
            {title.image_url && (
              <img
                src={title.image_url}
                alt=""
                className={styles.titleImage}
              />
            )}
          </div>

          <div>
            <h3 className={styles.titleName}>{title.title_name}</h3>

            {title.brand && (
              <span className={styles.brandBadge}>
                <img
                  src={title.brand.image_url}
                  alt=""
                  className={styles.brandImage}
                />
              </span>
            )}
          </div>

          <hr className={styles.divider} />

          <div className={styles.championSection}>
            {currentChampion ? (
              <>
                {currentChampion.image_url && (
                  <img
                    src={currentChampion.image_url}
                    alt=""
                    className={styles.championImage}
                  />
                )}
                <p className={styles.championName}>{currentChampion.name}</p>
                {activeReign && (
                  <p className={styles.reignSubtitle}>
                    Since {formatUniverseDateDisplay(activeReign.won_date)}
                    {activeDays !== null
                      ? ` · ${activeDays} ${activeDays === 1 ? "day" : "days"}`
                      : ""}
                  </p>
                )}
              </>
            ) : (
              <p className={styles.vacantText}>Vacant</p>
            )}
          </div>
        </div>

        <div className={styles.actionButtons}>
          <button
            type="button"
            aria-label={`Change champion for ${title.title_name}`}
            onClick={() => setSelectedTitleToEdit(title)}
            className={styles.changeButton}
          >
            Change champion
          </button>

          <div className={styles.secondaryActionsRow}>
            <button
              type="button"
              aria-label={`View history for ${title.title_name}`}
              onClick={() => setSelectedTitleHistory(title)}
              className={styles.historyButton}
            >
              History
            </button>

            <button
              type="button"
              aria-label={`Vacate ${title.title_name}`}
              onClick={() => handleOpenVacateModal(title)}
              className={styles.vacateButton}
            >
              Vacate
            </button>
          </div>

          {String(title.user_id) === String(user?.id) && (
            <button
              type="button"
              aria-label={`Delete ${title.title_name}`}
              className={styles.deleteTitleButton}
              onClick={() => handleDeleteTitle(title)}
            >
              Delete title
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className={styles.container} aria-labelledby="champions-title">
      <h1 id="champions-title" className={styles.title}>
        CHAMPIONS
      </h1>

      {loadError && <p role="alert">{loadError}</p>}

      {titles.length === 0 && (
        <p className={styles.emptyState}>
          No championships have been added yet.
        </p>
      )}

      {sortedBrands.map((brand) => {
        const brandTitles = titles.filter(
          (title) => (title.brand_id || title.brand?.id) === brand.id,
        );

        return (
          <div key={brand.id} className={styles.section}>
            <div className={styles.brandHeader}>
              {brand.image_url && (
                <img
                  src={brand.image_url}
                  alt={brand.name}
                  className={styles.brandLogo}
                />
              )}
              <h3 className={styles.brandHeaderTitle}>
                {brand.name} ({brandTitles.length})
              </h3>
              <button
                type="button"
                className={styles.addTitleButton}
                aria-label={`Add a title for ${brand.name}`}
                onClick={() => setSelectedBrandToAddTitle(brand.id)}
              >
                + Add title
              </button>
            </div>

            <div className={styles.grid}>
              {brandTitles.map(renderTitleCard)}
            </div>
            {brandTitles.length === 0 && <p>No titles for this brand yet.</p>}
          </div>
        );
      })}

      {interbrandTitles.length > 0 && (
        <div className={styles.section}>
          <div className={styles.brandHeader}>
            <h3 className={styles.interbrandTitle}>
              {sortedBrands.length > 0 ? "Interbrand" : "All titles"} (
              {interbrandTitles.length})
            </h3>
          </div>

          <div className={styles.grid}>
            {interbrandTitles.map(renderTitleCard)}
          </div>
        </div>
      )}

      {selectedTitleToEdit && (
        <ChangeTheChampionModal
          title={selectedTitleToEdit}
          defaultDate={currentUniverseDate}
          onClose={() => setSelectedTitleToEdit(null)}
          onSuccess={fetchChampionsData}
        />
      )}

      {selectedTitleHistory && (
        <ChampionHistoryModal
          title={selectedTitleHistory}
          currentUniverseDate={currentUniverseDate}
          onClose={() => setSelectedTitleHistory(null)}
          onHistoryChanged={fetchChampionsData}
        />
      )}

      {selectedTitleToVacate && (
        <AccessibleDialog
          overlayClassName={styles.titleModalOverlay}
          contentClassName={styles.changeModal}
          titleId="vacate-title-heading"
          onClose={() => setSelectedTitleToVacate(null)}
        >
          <h3 id="vacate-title-heading">Vacate title</h3>
          <p className={styles.changeModalSubtitle}>
            {selectedTitleToVacate.title_name}
          </p>

          {vacateError && (
            <p role="alert" className={styles.modalError}>
              {vacateError}
            </p>
          )}

          <form onSubmit={handleConfirmVacateTitle}>
            <UniverseDatePicker
              idPrefix="vacate-date"
              label="Date vacated (Universe calendar)"
              value={vacateDate}
              onChange={setVacateDate}
            />

            <div className={styles.changeModalActions}>
              <button
                type="button"
                onClick={() => setSelectedTitleToVacate(null)}
                disabled={vacating}
                className={styles.changeCancelButton}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={vacating}
                className={styles.vacateConfirmButton}
              >
                {vacating ? "Vacating..." : "Vacate title"}
              </button>
            </div>
          </form>
        </AccessibleDialog>
      )}

      {selectedBrandToAddTitle && (
        <CreateChampionTitleModal
          brands={brands}
          brandId={selectedBrandToAddTitle}
          onClose={() => setSelectedBrandToAddTitle(null)}
          onCreate={handleCreateTitle}
        />
      )}
    </section>
  );
}
