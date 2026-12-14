import styles from './like-heart.module.css';

export function LikeHeart({ liked, size = 32 }: { liked: boolean; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={styles.heart}
      data-reaction="heart"
      data-liked={liked}
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M17.5 31.7C14.3 28.9 2.4 20.8 2.4 12.5C2.4 3.3 13.1 1.5 17.7 10.1C23.2.6 33.9 3.4 33.5 12.4C33.1 20.1 22.8 28 17.5 31.7Z"
        strokeWidth="2"
      />
      <path
        className={styles.hatch}
        pathLength="1"
        strokeWidth="1.7"
        d="M5.2 11.2Q13 4.2 11.5 7.2L5 15Q4.1 16.4 14 8.8L6.6 18.3Q5.4 20.2 16.1 11.6L9.1 21.3Q8.2 22.7 25.2 6.6L11.6 23.8Q11.1 25 29 7.7L14.2 26Q13.9 27.1 30.9 10.8L17 28.2Q16.8 28.6 30 16"
      />
    </svg>
  );
}
