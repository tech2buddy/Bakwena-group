import { STATUS_LABEL, type Status } from "@/lib/admin/model";

export function StatusBadge({ status, size }: { status: Status; size?: "lg" }) {
  return (
    <span className={`a-badge s-${status}${size ? " lg" : ""}`}>
      <i aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}
