import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, GalleryHorizontal, LayoutGrid } from "lucide-react";

interface PlaceCarouselProps {
  items: { id: string; name: string; content: ReactNode }[];
}

export function PlaceCarousel({ items }: PlaceCarouselProps) {
  const [focusedId, setFocusedId] = useState(items[0]?.id);
  const [showAll, setShowAll] = useState(false);
  const index = Math.max(0, items.findIndex((item) => item.id === focusedId));
  const focused = items[index];
  const move = (direction: number) => setFocusedId(items[(index + direction + items.length) % items.length]!.id);

  if (!focused) return null;

  return (
    <section
      className={`ideas-explorer ${showAll ? "ideas-explorer--all" : ""}`}
      aria-label="Explore your group’s ideas"
      aria-roledescription={showAll ? undefined : "carousel"}
      tabIndex={showAll ? undefined : 0}
      onKeyDown={(event) => {
        if (showAll || event.target !== event.currentTarget) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowRight" ? 1 : -1);
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setFocusedId(items[event.key === "Home" ? 0 : items.length - 1]!.id);
        }
      }}
    >
      <div className="ideas-explorer__toolbar">
        <p>{showAll ? "A little of everything. Find your favourites." : "A few possibilities. A whole lot of yes."}</p>
        <div className="ideas-view" aria-label="Place view">
          <button type="button" aria-pressed={!showAll} onClick={() => setShowAll(false)}>
            <GalleryHorizontal aria-hidden="true" size={16} /> Explore
          </button>
          <button type="button" aria-pressed={showAll} onClick={() => setShowAll(true)}>
            <LayoutGrid aria-hidden="true" size={16} /> All places
          </button>
        </div>
      </div>

      <div className="ideas-fan">
        {items.map((item, i) => {
          const offset = i - index;
          return (
            <div
              className="ideas-slide"
              key={item.id}
              data-focused={i === index}
              data-distant={!showAll && Math.abs(offset) > 2}
              style={{ "--offset": offset, "--depth": Math.min(Math.abs(offset), 3), zIndex: 10 - Math.min(Math.abs(offset), 9), opacity: showAll || Math.abs(offset) <= 2 ? 1 : 0 } as CSSProperties}
              onFocusCapture={() => setFocusedId(item.id)}
            >
              {item.content}
              {!showAll && i !== index && (
                <button type="button" className="ideas-slide__focus" aria-label={`Focus ${item.name}`} onClick={() => setFocusedId(item.id)} />
              )}
            </div>
          );
        })}
      </div>

      {!showAll && (
        <div className="ideas-navigation">
          <button type="button" className="ideas-arrow" aria-label="Previous place" disabled={items.length < 2} onClick={() => move(-1)}>
            <ArrowLeft aria-hidden="true" size={20} />
          </button>
          <div className="ideas-navigation__selection">
            <p aria-live="polite" aria-atomic="true">{index + 1} of {items.length} ideas <span className="sr-only">— {focused.name}</span></p>
            <select aria-label="Focused place" value={focused.id} onChange={(event) => setFocusedId(event.target.value)}>
              {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <button type="button" className="ideas-arrow" aria-label="Next place" disabled={items.length < 2} onClick={() => move(1)}>
            <ArrowRight aria-hidden="true" size={20} />
          </button>
        </div>
      )}
    </section>
  );
}
