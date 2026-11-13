import { useState } from "react";
import { Button, Input } from "../../components/primitives";
import type { PreferenceItem } from "../../types/extraction";

const CATEGORIES: PreferenceItem["category"][] = [
  "interest",
  "avoidance",
  "availability",
  "mobility",
  "budget",
  "dietary",
  "pace",
];

interface AddPreferenceProps {
  onAdd: (item: PreferenceItem) => void;
}

export function AddPreference({ onAdd }: AddPreferenceProps) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [category, setCategory] = useState<PreferenceItem["category"]>("interest");
  const [hard, setHard] = useState(false);

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Add something
      </Button>
    );
  }

  function submit() {
    if (!value.trim()) return;
    onAdd({
      category,
      value: value.trim(),
      strength: hard ? "hard" : "soft",
      scope: "person",
      // Added by hand, so the evidence points at the person, not a message.
      evidence: { messageIndex: 0, quote: "Added by you" },
      confidence: 1,
    });
    setValue("");
    setHard(false);
    setOpen(false);
  }

  return (
    <div className="rounded-[16px] border border-line bg-paper p-4">
      <Input
        label="What should the group know?"
        value={value}
        placeholder="I'd like one quiet evening"
        onChange={(e) => setValue(e.target.value)}
      />

      <div className="mt-4 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            aria-pressed={c === category}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1.5 text-small transition-colors duration-150 ${
              c === category ? "bg-forest text-paper" : "border border-line text-muted-strong"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <label className="mt-4 flex items-center gap-2 text-small text-ink">
        <input type="checkbox" checked={hard} onChange={(e) => setHard(e.target.checked)} />
        This one can&rsquo;t be moved
      </label>

      <div className="mt-4 flex gap-2">
        <Button onClick={submit} disabled={!value.trim()}>
          Add
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
