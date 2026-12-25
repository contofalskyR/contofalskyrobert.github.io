// ── Serialized (JSON-safe) claim-detail types ─────────────────────────────────
// These mirror the wire shape the old client page received from
// GET /api/claims/[id]: every Prisma Date is an ISO-8601 string, nulls stay
// null. Client components (`ClaimInteractive` etc.) receive exactly this shape
// as props — do not pass raw Date objects across the server/client boundary or
// hydration breaks. Type-only imports of these from client files are fine
// (erased at compile time, so `server-only` is not violated).

export type RevisionDetail = {
  id: string;
  priorScore: number | null;
  newScore: number;
  reason: string | null;
  changedAt: string;
};

export type MetaEdgeDetail = {
  id: string;
  type: string;
  reason: string | null;
  createdAt: string;
  actorSource: { id: string; name: string };
};

export type LegislativeVoteRecord = {
  id: string;
  chamber: string;
  yesCount: number | null;
  noCount: number | null;
  abstainCount: number | null;
  totalSeats: number | null;
  passageThreshold: string | null;
  voteDate: string | null;
  passageType: string | null;
  byPartyJson: string | null;
  dataSource: string | null;
  _count: { memberVotes: number };
};

export type EdgeDetail = {
  id: string;
  type: string;
  evidenceType: string;
  createdAt: string;
  /** Automated checks approved this link (lib/verification.ts). */
  autoApproved: boolean;
  /** A person reviewed this link. */
  humanReviewed: boolean;
  /** The pipeline that wrote this link (claude_sourcing_v1 gets the machine-verified label). */
  ingestedBy: string;
  source: {
    id: string;
    name: string;
    url: string | null;
    publishedAt: string | null;
    methodologyType: string;
    externalId: string | null;
    politicalContext: {
      headOfGovernment: string | null;
      hogParty: string | null;
      country: string;
    } | null;
    legislativeVotes: LegislativeVoteRecord[];
  };
  revisions: RevisionDetail[];
  metaEdges: MetaEdgeDetail[];
};

export type ThresholdEventDetail = {
  id: string;
  triggeredBy: string;
  confirmedBy: string;
  note: string | null;
  evidenceSnapshot: string;
  createdAt: string;
  triggeredBySource: { name: string; url: string | null } | null;
};

export type ChildClaimDetail = {
  id: string;
  text: string;
  currentStatus: string;
  epistemicAxis: string | null;
  claimType: string;
  _count: { edges: number };
  /** Terminal transition only (take 1) — feeds resolveDisplayAxis so child
   *  badges can't leak a stale stored axis (leak site #5, 2026-07-10). */
  statusHistory: { toAxis: string; seq: number | null }[];
};

export type TopicTag = { id: string; name: string; slug: string; domain: string };

export type StatusTransitionSummary = {
  /** ClaimStatusHistory id — the transition's receipt is /receipts/<id>. */
  id: string;
  /** Explicit chain order (1..n per claim); null on unbackfilled legacy rows. */
  seq: number | null;
  fromAxis: string | null;
  toAxis: string;
  community: string;
  occurredAt: string;
  datePrecision: string | null;
  /** The step's own name, shown when a community confirms a status another one already gave. */
  label?: string;
};

export type ClaimDetail = {
  id: string;
  text: string;
  currentStatus: string;
  epistemicAxis: string | null;
  claimType: string;
  claimEmergedAt: string | null;
  claimEmergedPrecision: string | null;
  createdAt: string;
  /** Curated slug (externalId "trajectory:<slug>"), or null. */
  trajectorySlug: string | null;
  /** A congress_v1 enacted-law claim (externalId "congress_law_…"): the page
   *  lists the roll-call votes linked to it (lib/law-votes.ts). */
  isEnactedLaw: boolean;
  /** A retired duplicate (deleted, metadata.duplicateOf): the id of the claim
   *  that replaced it, which the page 308-redirects to. Null otherwise. */
  duplicateOf: string | null;
  humanReviewed: boolean;
  epistemicStatus: string | null;
  ingestedBy: string;
  verificationStatus: string | null;
  _count: { statusHistory: number };
  parent: { id: string; text: string } | null;
  children: ChildClaimDetail[];
  edges: EdgeDetail[];
  thresholdEvents: ThresholdEventDetail[];
  topics: { topic: TopicTag }[];
  /** Settling-curve transitions, newest first ([0] = latest, used by meta
   *  description + JSON-LD; the page timeline sorts ascending locally). */
  statusHistory: StatusTransitionSummary[];
};
