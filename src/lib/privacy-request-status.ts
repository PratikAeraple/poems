export type PrivacyRequestStatus = "RECEIVED" | "IDENTITY_CHECK" | "IDENTITY_VERIFIED" | "COMPLETED" | "DECLINED";

export function privacyRequestTransitionAllowed(current: PrivacyRequestStatus, next: PrivacyRequestStatus) {
  if (current === "COMPLETED" || current === "DECLINED") return false;
  if (next === "IDENTITY_CHECK") return current === "RECEIVED";
  if (next === "IDENTITY_VERIFIED") return current === "IDENTITY_CHECK";
  if (next === "COMPLETED") return current === "IDENTITY_VERIFIED";
  if (next === "DECLINED") return true;
  return false;
}
