/** Small red badge beside the name of a sales person / manager whose account is inactive. */
export default function InactiveBadge({ user }) {
  if (String(user?.status || "").trim().toLowerCase() !== "inactive") return null;
  // A space, not a margin: in a narrow column the badge goes under the name, in line with it
  return <>{" "}<span className="inline-block align-middle px-2 py-0.5 bg-red-50 text-red-700 rounded text-xs font-medium whitespace-nowrap">Inactive</span></>;
}
