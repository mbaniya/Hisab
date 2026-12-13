import type { Group } from "../lib/ledger";

// Small, distinct category marks for use at the counter.
export function StockArt({ group }: { group: Group }) {
  const fill = {
    live: "#fff1d9",
    ready: "#ffede5",
    cut: "#fce8e6",
    goat: "#f5eade",
    liveGoat: "#f5eade",
  }[group];
  return (
    <span className="stock-art" style={{ background: fill }}>
      <svg
        viewBox="0 0 56 56"
        fill="none"
        aria-hidden="true"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {group === "live" ? (
          <>
            <path fill="#de4530" d="M20 19C12 10 21 6 24 11 25 1 33 5 32 11 38 4 43 13 35 20Z" />
            <path fill="#ea503d" d="M30 29Q33 46 41 38 45 33 37 26Z" />
            <path fill="#ffb139" d="M34 22Q43 20 47 27L36 30Z" />
            <path
              fill="#fffcf5"
              stroke="#b37c4f"
              strokeWidth="1.6"
              d="M10 43C17 38 16 27 18 22 20 12 36 12 38 22L36 26Q32 31 36 36L41 43 32 41 30 47 23 43 16 47 16 42Z"
            />
            <path fill="#ffcb70" d="M12 42Q20 35 20 24C21 35 26 38 33 40L30 45 23 41 17 45 17 41Z" />
            <circle cx="30.5" cy="23.5" r="2.6" fill="#44261d" />
            <circle cx="31.2" cy="22.7" r=".8" fill="#fff" />
            <path stroke="#ed7651" strokeWidth="1.6" d="M27 29l1-1m2 1 1-1" />
          </>
        ) : group === "ready" ? (
          <>
            <path
              fill="#ffe4ba"
              stroke="#ba7757"
              strokeWidth="1.3"
              d="m34 19 5-6q-1-6 4-4 1 2 3 2 3 3-2 5l-6 7ZM17 17l-5-4q-5 1-4-4 3-1 3-3 5-2 5 4l6 5Z"
            />
            <path
              fill="#e98765"
              stroke="#b65b43"
              strokeWidth="1.4"
              d="M19 13q-7 0-5 8l2 9-7 8q-3 7 10 5l21-3 5-12q3-13-11-11Z"
            />
            <path
              fill="#ffb58a"
              stroke="#be6b51"
              strokeWidth="1.5"
              d="M12 34q3-19 17-19 12 1 13 15 1 13-14 14-18 1-16-10Z"
            />
            <path fill="#f89870" d="M13 34q12 9 27-8 7 17-14 17-13 0-13-9Z" />
            <path
              fill="#ffbc97"
              stroke="#bc644b"
              strokeWidth="1.4"
              d="M42 26q9-3 5 7-2 6-9 9-6 3-7-3 1-7 11-13Z"
            />
            <path stroke="#ffdbc1" strokeWidth="3" d="M19 29q2-7 8-8" />
          </>
        ) : group === "cut" ? (
          <>
            <path
              fill="#fff9f2"
              stroke="#c38168"
              strokeWidth="1.4"
              d="m33 36 7 6q-1 5 3 5 3 0 3-3 6 0 3-5l-5-1-7-6ZM19 23l-6-7q-6 1-5-4 1-2 3-2-1-5 4-4 3 1 3 6l6 7Z"
            />
            <path
              fill="#f29178"
              stroke="#c45241"
              strokeWidth="1.4"
              d="M17 20q0-4 5-4 6 4 12 4 11 1 10 12 0 8-10 8-6 0-10-8Z"
            />
            <path
              fill="#eb705e"
              stroke="#b64b3f"
              strokeWidth="1.4"
              d="M23 25q9-5 11 3 0 4 4 6l-5 5q-6-2-11 1-11 4-13-4-1-10 14-11Z"
            />
            <path stroke="#ffc4a6" strokeWidth="3" d="M14 33Q16 28 24 29M27 22l7 2" />
          </>
        ) : (
          <>
            <path
              fill="#83543e"
              d="M19 21Q9 13 14 5 15 14 25 15l4 5ZM37 21Q47 13 42 5 41 14 31 15l-4 5ZM23 40l5 11 5-11Z"
            />
            <path
              fill="#c68657"
              stroke="#9e6240"
              strokeWidth="1.4"
              d="M17 20Q2 16 6 23q3 7 12 5M39 20q15-4 11 3-3 7-12 5"
            />
            <path
              fill="#d89c67"
              stroke="#915c3a"
              strokeWidth="1.5"
              d="M15 24Q16 13 28 13T41 24L35 40Q28 49 21 40Z"
            />
            <path fill="#ffebcb" d="M22 15q6-3 12 0l-4 12 5 11q-1 6-7 6t-7-6l5-11Z" />
            <g fill="#513423">
              <circle cx="21" cy="26" r="2.1" />
              <circle cx="35" cy="26" r="2.1" />
              <path d="M24 36q4-2 8 0l-4 4Z" />
            </g>
          </>
        )}
      </svg>
    </span>
  );
}
