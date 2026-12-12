/** A small ink drawing beside each of the three primary destinations. */
const drawings = {
  About: (
    <>
      <path d="M7 62q36-4 76-1l35 2M25 66l35 1m13 0 22-1" />
      <path
        fill="currentColor"
        stroke="none"
        d="M63 62c-5-16 3-22 8-26-5-5-3-11-2-17l6 6q5-1 9 1l8-5q0 13-7 17 7 11 2 24Z"
      />
      <path d="M71 60c-13 2-22-1-21-7 1-5 6-4 7-3" strokeWidth="4" />
      <path d="M13 60q-2-9-7-13m11 12q-2-14 3-21m-2 21 9-12m75 13 2-9m1 10q3-8 9-10" />
      <path
        className="night-star"
        fill="currentColor"
        d="M34 15q0 7 6 8-6 1-7 7 0-6-6-7 6-2 7-8Z"
      />
      <path strokeDasharray="1 5" d="M38 42q-5-7 0-9t3 4c-6 5-11-2-8-8" />
    </>
  ),
  Uses: (
    <>
      <path d="m6 63 91-1 23 1M13 52 12 11q1-4 5-4l57 1q4 0 4 3l1 41m-60-4-1-35 54 1 1 34Z" />
      <path d="M12 52 4 59l2 3h78l3-3-8-7ZM36 57h19m-28-3h36m-34-21 7-6-8-5m14 11h10" />
      <path d="M90 38q13-3 24 0l-3 21q-9 5-18 0Zm24 3q12-1 9 6-2 5-10 6" />
      <path
        className="coffee-steam"
        d="M98 30c-8-8 5-9 0-17m8 17c-6-4 5-10 0-14"
      />
    </>
  ),
  Writing: (
    <>
      <path d="M65 62Q42 48 9 53L4 23l7-1m55 40q25-14 55-9l3-32-8 1" />
      <path d="M65 60Q46 44 15 47l-4-34q32-3 52 15 21-16 53-16l-1 35q-31-3-50 13Zm-2-32 2 31" />
      <path d="M23 23q17-1 31 8m-30-1q11-2 23 4m-22 3q14-1 28 6m22-12q10-6 27-8m-26 15q8-6 19-7m-17 12q10-5 25-6" />
      <path
        className="bookmark"
        fill="currentColor"
        d="m91 48 8-1-1 19-4-5-5 6Z"
      />
    </>
  ),
};

export function SiteHeading({ title }: { title: keyof typeof drawings }) {
  return (
    <div className="site-heading">
      <h1 className="site-title">{title}</h1>
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.75"
        viewBox="0 0 128 72"
      >
        {drawings[title]}
      </svg>
    </div>
  );
}
