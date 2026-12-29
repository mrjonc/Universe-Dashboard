import {
  CALENDAR_DAYS,
  DEFAULT_UNIVERSE_DAY,
  DEFAULT_UNIVERSE_MONTH_INDEX,
  DEFAULT_UNIVERSE_YEAR,
  formatUniverseDate,
  MONTHS,
  parseUniverseDate,
} from "../../lib/universeDate.js";
import styles from "./champion.module.css";

export default function UniverseDatePicker({ idPrefix, label, value, onChange }) {
  const parsed = parseUniverseDate(value) || {
    year: DEFAULT_UNIVERSE_YEAR,
    monthIndex: DEFAULT_UNIVERSE_MONTH_INDEX,
    day: DEFAULT_UNIVERSE_DAY,
  };

  const handlePartChange = (part, rawValue) => {
    const next = { ...parsed, [part]: Number(rawValue) };
    onChange(formatUniverseDate(next.year, next.monthIndex, next.day));
  };

  return (
    <fieldset className={styles.dateFieldset}>
      <legend className={styles.changeModalLabel}>{label}</legend>
      <div className={styles.datePickerGrid}>
        <select
          id={`${idPrefix}-day`}
          aria-label={`${label} day`}
          value={parsed.day}
          onChange={(event) => handlePartChange("day", event.target.value)}
          className={styles.dateSelect}
        >
          {CALENDAR_DAYS.map((day) => (
            <option key={day} value={day}>
              Day {day}
            </option>
          ))}
        </select>

        <select
          id={`${idPrefix}-month`}
          aria-label={`${label} month`}
          value={parsed.monthIndex}
          onChange={(event) => handlePartChange("monthIndex", event.target.value)}
          className={styles.dateSelect}
        >
          {MONTHS.map((month, index) => (
            <option key={month} value={index}>
              {month}
            </option>
          ))}
        </select>

        <input
          id={`${idPrefix}-year`}
          type="number"
          min="1900"
          max="9999"
          step="1"
          aria-label={`${label} year`}
          value={parsed.year}
          onChange={(event) => handlePartChange("year", event.target.value)}
          className={styles.dateYearInput}
        />
      </div>
    </fieldset>
  );
}
