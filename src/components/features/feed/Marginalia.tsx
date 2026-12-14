import styles from './feed.module.css';

// A margin drawing for the fictional windowsill entry. Published covers retain their own framing.
export function Marginalia() {
  return (
    <svg
      viewBox="0 0 220 124"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={styles.sketch}
      aria-hidden="true"
    >
      <g transform="rotate(-4 100 100)">
        <path d="M5 108q77-3 167 2l38 3m-189-2q52-3 83 1m36 3 35 1" strokeWidth=".95" />
        <path d="M28 66q1 23 10 34c5 7 37 9 44-1q8-11 9-33M29 65c3-9 60-7 62 0 0 9-61 7-62 0Z" />
        <path d="M34 67q18-6 50 0M28 74c-22-12-24 18 7 21m-5-16c-17-10-12 8 3 11m4-16q2 15 9 23M51 53c-11-8 9-14 3-24m8 25c-7-8 6-10 5-16" />
        <path d="M114 57c2 15 4 41 9 45 4 5 41 6 46 1 4-5 9-33 10-44m-65-2c2-9 68-7 65 2-1 6-61 7-65-2Z" />
        <path d="M178 68c29-16 29 18-4 24m3-18c23-15 19 8-2 12m-48-18q1 21 5 29m2-27q0 17 2 23m5-23q0 10 1 13" />
        <path
          fill="var(--color-navigation-active)"
          fillOpacity=".42"
          d="M148 60q3-24-11-43m12 41q9-32 25-42m-23 37q-8-16-26-17m14-15q-22 6-24-16c14 0 23 8 24 16Zm-9 16c-7 12-24 2-25-3q13-8 25 3Zm36-13c-1-18 17-17 23-19q-4 21-23 19Zm-10 17c10-15 26-9 31-4q-14 14-31 4Zm-6-10c-9-11 0-23 4-27 4 10 6 18-4 27Z"
        />
        <path
          strokeWidth=".9"
          d="M120 9l18 11m-26 16 15 2m25-25-2 16m18-6 13-12m-21 30 18-4M66 103l13-3m72 4 16-3"
        />
      </g>
    </svg>
  );
}
