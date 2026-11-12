import { Avatar, Pill } from "../primitives";
import type { Participant } from "../../types/domain";

interface MemberListProps {
  participants: Participant[];
}

export function MemberList({ participants }: MemberListProps) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {participants.map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-3">
          <Avatar name={p.name} />
          <span className="flex-1 text-body text-ink">{p.name}</span>
          {p.role === "host" && <Pill tone="neutral">Host</Pill>}
        </li>
      ))}
    </ul>
  );
}
