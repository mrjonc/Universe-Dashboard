import { Fragment, useMemo } from "react";
import AccessibleDialog from "../../components/AccessibleDialog.jsx";
import {
  getCurrentWinnerSelectValue,
  getMatchTeams,
  getMatchWinnerOptions,
  MATCH_TYPES,
  RUMBLE_MATCH_TYPES,
} from "./calendarHelpers.js";
import WrestlerPicker from "./WrestlerPicker.jsx";
import styles from "./CalendarModal.module.css";

export default function BookingModal({
  activeShow,
  matchesData,
  segmentsData,
  cardOrder = [],
  wrestlers = [],
  onClose,
  onSave,
  onAddCard,
  onMoveCard,
  onRemoveMatch,
  onMatchChange,
  onTeamWrestlerSelect,
  onAddManager,
  onManagerChange,
  onRemoveManager,
  onMatchWinnerChange,
  onRemoveSegment,
  onSegmentChange,
  onSegmentWrestlerSelect,
  onAddWrestlerToSegment,
}) {
  const sortedWrestlers = useMemo(
    () =>
      [...wrestlers].sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [wrestlers],
  );

  const handleManagerInputChange = (matchIndex, teamKey, managerIdx, rawName) => {
    const matched = sortedWrestlers.find(
      (wrestler) =>
        wrestler.name?.toLocaleLowerCase() ===
        rawName.trim().toLocaleLowerCase(),
    );

    onManagerChange(matchIndex, teamKey, managerIdx, {
      wrestlerId: matched ? String(matched.id) : null,
      name: matched ? matched.name : rawName,
    });
  };

  return (
    <AccessibleDialog
      overlayClassName={styles.modalOverlay}
      contentClassName={styles.modalContent}
      titleId="booking-title"
      onClose={onClose}
    >
      <h3 id="booking-title">
        {activeShow.events?.name || activeShow.events?.event_name || "Booking"}
      </h3>

      <h4>SHOW CARD ORDER</h4>
      {cardOrder.map((card, cardIndex) => {
        const isMatch = card.type === "match";
        const match = isMatch ? matchesData[card.index] : null;
        const segment = isMatch ? null : segmentsData[card.index];
        if (!match && !segment) return null;

        const itemNumber = cardOrder
          .slice(0, cardIndex + 1)
          .filter((item) => item.type === card.type).length;
        const matchConfig = match
          ? getMatchTeams(match.match_type || "1v1")
          : null;
        const winnerOptions = match
          ? getMatchWinnerOptions(match, sortedWrestlers)
          : [];

        return (
          <Fragment key={`${card.type}-${card.index}`}>
            <div className={styles.matchBox}>
              <div className={styles.cardItemHeader}>
                <h5>
                  {isMatch ? `Match ${itemNumber}` : `Segment ${itemNumber}`}
                </h5>
                <div className={styles.cardItemControls}>
                  <button
                    type="button"
                    className={styles.controlMoveBtn}
                    aria-label={`Move ${card.type} ${itemNumber} up`}
                    onClick={() => onMoveCard(cardIndex, -1)}
                    disabled={cardIndex === 0}
                  >
                    ↑ Up
                  </button>
                  <button
                    type="button"
                    className={styles.controlMoveBtn}
                    aria-label={`Move ${card.type} ${itemNumber} down`}
                    onClick={() => onMoveCard(cardIndex, 1)}
                    disabled={cardIndex === cardOrder.length - 1}
                  >
                    ↓ Down
                  </button>
                  <button
                    type="button"
                    className={styles.controlDeleteBtn}
                    aria-label={`Delete ${card.type} ${itemNumber}`}
                    onClick={() =>
                      isMatch
                        ? onRemoveMatch(card.index)
                        : onRemoveSegment(card.index)
                    }
                    disabled={isMatch && matchesData.length === 1}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {match && (
                <>
                  <label htmlFor={`match-${card.index}-stipulation`}>
                    Stipulation
                  </label>
                  <input
                    id={`match-${card.index}-stipulation`}
                    type="text"
                    value={match.stipulation}
                    onChange={(event) =>
                      onMatchChange(
                        card.index,
                        "stipulation",
                        event.target.value,
                      )
                    }
                  />

                  <label htmlFor={`match-${card.index}-type`}>Match type</label>
                  <select
                    id={`match-${card.index}-type`}
                    value={match.match_type || "1v1"}
                    onChange={(event) =>
                      onMatchChange(
                        card.index,
                        "match_type",
                        event.target.value,
                      )
                    }
                  >
                    {MATCH_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                    <optgroup label="ROYAL RUMBLE">
                      {RUMBLE_MATCH_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>

                  {matchConfig.isRumble ? (
                    <div className={styles.rumbleParticipants}>
                      <strong>
                        Royal Rumble Entries ({matchConfig.size} Wrestlers)
                      </strong>
                      <div className={styles.rumbleGrid}>
                        {Array.from({ length: matchConfig.size }).map(
                          (_, wIdx) => (
                            <div key={wIdx} className={styles.rumbleEntry}>
                              <span>#{wIdx + 1}</span>
                              <WrestlerPicker
                                id={`match-${card.index}-participant-${wIdx}`}
                                label={`Wrestler ${wIdx + 1} in match ${itemNumber}`}
                                value={String(
                                  (match.participants || [])[wIdx] || "",
                                )}
                                wrestlers={sortedWrestlers}
                                onChange={(wrestlerId) =>
                                  onTeamWrestlerSelect(
                                    card.index,
                                    "participants",
                                    wIdx,
                                    wrestlerId,
                                  )
                                }
                              />
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={styles.matchTeams}>
                      {matchConfig.map((team, teamIndex) => {
                        const teamManagers = match.managers?.[team.key] || [];

                        return (
                          <Fragment key={team.key}>
                            <div className={styles.matchTeam}>
                              <strong>{team.label}</strong>
                              {Array.from({ length: team.size }).map(
                                (_, wIdx) => (
                                  <WrestlerPicker
                                    id={`match-${card.index}-${team.key}-wrestler-${wIdx}`}
                                    label={`${team.label}, wrestler ${wIdx + 1}, match ${itemNumber}`}
                                    key={wIdx}
                                    value={String(match[team.key]?.[wIdx] || "")}
                                    wrestlers={sortedWrestlers}
                                    onChange={(wrestlerId) =>
                                      onTeamWrestlerSelect(
                                        card.index,
                                        team.key,
                                        wIdx,
                                        wrestlerId,
                                      )
                                    }
                                  />
                                ),
                              )}

                              <div className={styles.managersSection}>
                                {teamManagers.map((manager, managerIdx) => (
                                  <div
                                    key={managerIdx}
                                    className={styles.managerRow}
                                  >
                                    <input
                                      type="text"
                                      list="booking-managers-list"
                                      aria-label={`Manager ${managerIdx + 1} for ${team.label}, match ${itemNumber}`}
                                      placeholder="Manager (roster or custom)"
                                      value={manager.name || ""}
                                      onChange={(event) =>
                                        handleManagerInputChange(
                                          card.index,
                                          team.key,
                                          managerIdx,
                                          event.target.value,
                                        )
                                      }
                                    />
                                    <button
                                      type="button"
                                      className={styles.removeManagerBtn}
                                      aria-label={`Remove manager ${managerIdx + 1} from ${team.label}`}
                                      onClick={() =>
                                        onRemoveManager(
                                          card.index,
                                          team.key,
                                          managerIdx,
                                        )
                                      }
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  className={styles.addManagerBtn}
                                  onClick={() =>
                                    onAddManager(card.index, team.key)
                                  }
                                >
                                  + Add manager
                                </button>
                              </div>
                            </div>
                            {teamIndex < matchConfig.length - 1 && (
                              <span className={styles.versus}>VS</span>
                            )}
                          </Fragment>
                        );
                      })}
                    </div>
                  )}

                  <div className={styles.winnerField}>
                    <label htmlFor={`match-${card.index}-winner`}>
                      Winner (optional)
                    </label>
                    <select
                      id={`match-${card.index}-winner`}
                      value={getCurrentWinnerSelectValue(match)}
                      onChange={(event) =>
                        onMatchWinnerChange(card.index, event.target.value)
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
                </>
              )}

              {segment && (
                <>
                  <label htmlFor={`segment-${card.index}-title`}>
                    Segment title
                  </label>
                  <input
                    id={`segment-${card.index}-title`}
                    type="text"
                    placeholder="e.g. Champion promo, backstage attack..."
                    value={segment.title}
                    onChange={(event) =>
                      onSegmentChange(card.index, "title", event.target.value)
                    }
                  />

                  <label htmlFor={`segment-${card.index}-description`}>
                    Description
                  </label>
                  <textarea
                    id={`segment-${card.index}-description`}
                    placeholder="Describe what happens in the scene..."
                    value={segment.description}
                    onChange={(event) =>
                      onSegmentChange(
                        card.index,
                        "description",
                        event.target.value,
                      )
                    }
                  />

                  <span>Participants</span>
                  {segment.selected_wrestlers.map(
                    (wrestlerId, wrestlerIndex) => (
                      <WrestlerPicker
                        id={`segment-${card.index}-participant-${wrestlerIndex}`}
                        label={`Participant ${wrestlerIndex + 1} in segment ${itemNumber}`}
                        key={wrestlerIndex}
                        value={String(wrestlerId || "")}
                        wrestlers={sortedWrestlers}
                        onChange={(id) =>
                          onSegmentWrestlerSelect(card.index, wrestlerIndex, id)
                        }
                      />
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => onAddWrestlerToSegment(card.index)}
                  >
                    + Add participant
                  </button>
                </>
              )}
            </div>
            <div className={styles.insertCardActions}>
              <button
                type="button"
                onClick={() => onAddCard("match", cardIndex)}
              >
                + Add match below
              </button>
              <button
                type="button"
                onClick={() => onAddCard("segment", cardIndex)}
              >
                + Add segment below
              </button>
            </div>
          </Fragment>
        );
      })}

      <datalist id="booking-managers-list">
        {sortedWrestlers.map((wrestler) => (
          <option key={wrestler.id} value={wrestler.name} />
        ))}
      </datalist>

      <div className={styles.insertCardActions}>
        <button
          type="button"
          onClick={() => onAddCard("match", cardOrder.length - 1)}
        >
          + Add match to card
        </button>
        <button
          type="button"
          onClick={() => onAddCard("segment", cardOrder.length - 1)}
        >
          + Add segment to card
        </button>
      </div>

      <div
        className={`${styles.modalActions} ${styles.modalFooterActions} ${styles.stickyFooter}`}
      >
        <button type="button" onClick={onClose} className={styles.btnCancel}>
          Cancel
        </button>
        <button type="button" onClick={onSave} className={styles.btnPrimary}>
          Save card
        </button>
      </div>
    </AccessibleDialog>
  );
}
