import { posterUrl } from "@/lib/api";

/** Stable hue per title, so a title without artwork always gets the same placeholder. */
function hueFor(text: string): number {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

export function Poster({
  title,
  posterPath,
  size = "w342",
  className = "",
}: {
  title: string;
  posterPath: string | null;
  size?: "w185" | "w342" | "w500";
  className?: string;
}) {
  const frame = `aspect-[2/3] overflow-hidden rounded-lg bg-raised ${className}`;
  if (posterPath) {
    return (
      <div className={frame}>
        <img
          src={posterUrl(posterPath, size)}
          alt={`Poster for ${title}`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  const hue = hueFor(title);
  return (
    <div
      className={`${frame} flex items-end p-[8%]`}
      style={{
        background: `linear-gradient(155deg, hsl(${hue} 45% 32%), hsl(${(hue + 50) % 360} 50% 14%))`,
      }}
      aria-hidden
    >
      <span className="line-clamp-4 text-[0.8em] font-semibold leading-tight text-white/90">
        {title}
      </span>
    </div>
  );
}
