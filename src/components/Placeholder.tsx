/**
 * Stands in for artwork. Once you have a file, put it in /public and pass
 * `src`: <Placeholder src="./mating.png" alt="..." ... />
 */
export function Placeholder({ title, note, src, alt = "", ratio = "16 / 9" }: {
  title: string; note?: string; src?: string; alt?: string; ratio?: string;
}) {
  if (src) return <img className="art" src={src} alt={alt} style={{ aspectRatio: ratio }} />;
  return (
    <div className="placeholder" style={{ aspectRatio: ratio }}>
      <strong>{title}</strong>
      {note && <span>{note}</span>}
    </div>
  );
}
