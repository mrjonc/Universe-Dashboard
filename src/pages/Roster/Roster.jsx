import { useCallback, useEffect, useState } from "react";
import LoadingSpinner from "../../components/LoadingSpinner.jsx";
import { useAuth } from "../../context/useAuth.js";
import {
  getTagTeams,
  groupItemsByBrand,
  sortBrands,
} from "../../lib/rosterHelpers.js";
import { supabase } from "../../lib/supabaseClient.js";
import CreateWrestlerOrTagModal from "./CreateWrestlerOrTagModal.jsx";
import TagTeamCard from "./TagTeamCard.jsx";
import WrestlerCard from "./WrestlerCard.jsx";
import styles from "./roster.module.css";

export default function Roster() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("superstars");
  const [wrestlers, setWrestlers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [tagTeams, setTagTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState(null);

  const fetchRosterData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError("");
    try {
      const [brandsRes, teamsData] = await Promise.all([
        supabase.from("brands").select("*"),
        getTagTeams(),
      ]);

      if (brandsRes.error) throw brandsRes.error;
      setBrands(brandsRes.data || []);
      setTagTeams(teamsData || []);

      let { data: userSuperstars, error: userSupErr } = await supabase
        .from("user_superstars")
        .select("*, brands (id, name, image_url)")
        .eq("user_id", user.id);

      if (userSupErr) throw userSupErr;

      if (!userSuperstars || userSuperstars.length === 0) {
        const { data: globalSuperstars, error: globalErr } = await supabase
          .from("superstars")
          .select("*");

        if (globalErr) throw globalErr;
        if (globalSuperstars?.length > 0) {
          const uniqueGlobal = Array.from(
            new Map(globalSuperstars.map((s) => [s.id, s])).values(),
          );

          const payload = uniqueGlobal.map((s) => ({
            user_id: user.id,
            superstar_id: s.id,
            name: s.name,
            brand_id: s.brand_id,
            image_url: s.image_url,
          }));

          const { data: insertedData, error: insertErr } = await supabase
            .from("user_superstars")
            .insert(payload)
            .select("*, brands (id, name, image_url)");

          if (insertErr) throw insertErr;
          userSuperstars = insertedData;
        }
      }

      if (userSuperstars?.length > 0) {
        userSuperstars.sort((a, b) => a.name.localeCompare(b.name));
      }

      setWrestlers(userSuperstars || []);
    } catch (err) {
      console.error("Failed to load roster data:", err);
      setLoadError("Could not load the roster.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchRosterData();
  }, [fetchRosterData]);

  const handleEditWrestler = useCallback((wrestler) => {
    setItemToEdit({ type: "wrestler", data: wrestler });
    setIsModalOpen(true);
  }, []);

  const handleEditTeam = useCallback((team) => {
    setItemToEdit({ type: "tagteam", data: team });
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setItemToEdit(null);
  };

  const handleUpdateWrestlerBrand = useCallback(
    async (wrestlerId, newBrandId, newBrandObj) => {
      const { error } = await supabase
        .from("user_superstars")
        .update({ brand_id: newBrandId })
        .eq("id", wrestlerId);

      if (error) {
        console.error("Failed to update wrestler brand:", error.message);
        throw error;
      }

      setWrestlers((prev) =>
        prev
          .map((wrestler) =>
            wrestler.id === wrestlerId
              ? { ...wrestler, brand_id: newBrandId, brands: newBrandObj }
              : wrestler,
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    },
    [],
  );

  const handleUpdateTeamBrand = useCallback(
    (teamId, newBrandId, newBrandObj) => {
      setTagTeams((prev) =>
        prev.map((team) =>
          team.id === teamId
            ? { ...team, brand_id: newBrandId, brand: newBrandObj }
            : team,
        ),
      );
    },
    [],
  );

  const handleDeleteWrestler = useCallback(async (id) => {
    const { error } = await supabase
      .from("user_superstars")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Failed to delete wrestler:", error.message);
      alert("Could not delete wrestler.");
      return;
    }

    setWrestlers((prev) => prev.filter((superstar) => superstar.id !== id));
  }, []);

  const handleDeleteTeam = useCallback((id) => {
    setTagTeams((prev) => prev.filter((team) => team.id !== id));
  }, []);

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <LoadingSpinner />
      </div>
    );
  }

  const sortedBrands = sortBrands(brands);
  const groupedWrestlers = groupItemsByBrand(
    sortedBrands,
    wrestlers,
    (w) => w.brand_id,
  );
  const freeAgents = wrestlers.filter((w) => !w.brand_id);

  const groupedTagTeams = groupItemsByBrand(
    sortedBrands,
    tagTeams,
    (t) => t.brand?.id || t.brand_id,
  );
  const freeAgentTeams = tagTeams.filter((t) => !t.brand?.id && !t.brand_id);

  const renderRosterSections = ({
    groupedItems,
    freeAgentItems,
    totalCount,
    emptyMessage,
    renderCard,
  }) => (
    <>
      {sortedBrands.map((brand) => {
        const group = groupedItems[brand.id];
        if (!group || group.items.length === 0) return null;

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
                {brand.name} ({group.items.length})
              </h3>
            </div>

            <div className={styles.grid}>{group.items.map(renderCard)}</div>
          </div>
        );
      })}

      {freeAgentItems.length > 0 && (
        <div className={styles.section}>
          <div className={styles.brandHeader}>
            <h3 className={styles.freeAgentTitle}>
              Free Agents ({freeAgentItems.length})
            </h3>
          </div>

          <div className={styles.grid}>{freeAgentItems.map(renderCard)}</div>
        </div>
      )}

      {totalCount === 0 && <p role="status">{emptyMessage}</p>}
    </>
  );

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>ROSTER</h1>
      {loadError && <p role="alert">{loadError}</p>}

      <div className={styles.controlsBar}>
        <div
          className={styles.tabsContainer}
          role="group"
          aria-label="Roster type"
        >
          <button
            type="button"
            aria-pressed={activeTab === "superstars"}
            onClick={() => setActiveTab("superstars")}
            className={`${styles.tabButton} ${
              activeTab === "superstars" ? styles.tabButtonActive : ""
            }`}
          >
            SUPERSTARS
          </button>

          <button
            type="button"
            aria-pressed={activeTab === "tagteams"}
            onClick={() => setActiveTab("tagteams")}
            className={`${styles.tabButton} ${
              activeTab === "tagteams" ? styles.tabButtonActive : ""
            }`}
          >
            TAG TEAMS
          </button>
        </div>

        <button
          type="button"
          aria-label="Add wrestler or tag team"
          title="Add wrestler or tag team"
          onClick={() => {
            setItemToEdit(null);
            setIsModalOpen(true);
          }}
          className={styles.addButton}
        >
          + Add new
        </button>
      </div>

      {activeTab === "superstars" &&
        renderRosterSections({
          groupedItems: groupedWrestlers,
          freeAgentItems: freeAgents,
          totalCount: wrestlers.length,
          emptyMessage: "No wrestlers have been added.",
          renderCard: (wrestler) => (
            <WrestlerCard
              key={wrestler.id}
              wrestler={wrestler}
              brands={brands}
              onUpdateBrand={handleUpdateWrestlerBrand}
              onEdit={handleEditWrestler}
              onDelete={handleDeleteWrestler}
            />
          ),
        })}

      {activeTab === "tagteams" &&
        renderRosterSections({
          groupedItems: groupedTagTeams,
          freeAgentItems: freeAgentTeams,
          totalCount: tagTeams.length,
          emptyMessage: "No tag teams have been added.",
          renderCard: (team) => (
            <TagTeamCard
              key={team.id}
              team={team}
              brands={brands}
              onUpdateBrand={handleUpdateTeamBrand}
              onEditTeam={handleEditTeam}
              onDeleteTeam={handleDeleteTeam}
            />
          ),
        })}

      {isModalOpen && (
        <CreateWrestlerOrTagModal
          brands={brands}
          wrestlers={wrestlers}
          itemToEdit={itemToEdit}
          onClose={handleCloseModal}
          onSuccess={() => {
            fetchRosterData();
            handleCloseModal();
          }}
        />
      )}
    </div>
  );
}
