"use client";


import WorkspaceNav from "@/components/WorkspaceNav";
import Link from "next/link";
import {api} from "@/lib/workspace-client";
import {potentialMatch} from "@/lib/project-match";
import { useEffect, useMemo, useState } from "react";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

type DiscoveryResult = {
  source_id: string;
  title: string;
  url: string;
  snippet: string;
  date: string | null;
  lane: string;
  source_type:
    | "hiring_signal"
    | "regulatory_or_government"
    | "industry_or_project_source"
    | "general_web";
};

type DiscoveryResponse = {
  generated_at: string;
  lane_count: number;
  result_count: number;
  results: DiscoveryResult[];
  error?: string;
};

type Candidate = {
  project_name: string;
  company_name: string;
  location: string;
  project_type: string;
  likely_stage:
    | "Discovery"
    | "Early Planning"
    | "Feasibility"
    | "Regulatory & Environmental"
    | "FEED / Engineering"
    | "Construction"
    | "Unknown";
  confidence: "Low" | "Medium" | "High";
  project_status:
    | "Active"
    | "Early"
    | "Deferred"
    | "On Hold"
    | "Completed"
    | "Cancelled"
    | "Unknown";
  trigger_type:
    | "Project announcement"
    | "Capital / funding"
    | "Engineering / FEED"
    | "Regulatory"
    | "Hiring"
    | "Expansion / development"
    | "Construction"
    | "Other";
  why_it_matters: string;
  recommended_next_action: string;
  supporting_source_ids: string[];
  existing_match_id?: string;
  match_reason?: string;
};

type QualificationResponse = {
  qualified_at: string;
  candidate_count: number;
  candidates: Candidate[];
  error?: string;
};

const sourceMeta: Record<
  DiscoveryResult["source_type"],
  { label: string; classes: string }
> = {
  hiring_signal: {
    label: "Hiring signal",
    classes: "border-amber-200 bg-amber-50 text-amber-800",
  },
  regulatory_or_government: {
    label: "Regulatory / government",
    classes: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  industry_or_project_source: {
    label: "Project / industry",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
  },
  general_web: {
    label: "General web",
    classes: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

const confidenceClasses: Record<Candidate["confidence"], string> = {
  High: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Medium: "border-amber-200 bg-amber-50 text-amber-800",
  Low: "border-slate-200 bg-slate-100 text-slate-600",
};

const statusClasses: Record<Candidate["project_status"], string> = {
  Active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Early: "border-blue-200 bg-blue-50 text-blue-700",
  Deferred: "border-amber-200 bg-amber-50 text-amber-800",
  "On Hold": "border-amber-200 bg-amber-50 text-amber-800",
  Completed: "border-slate-200 bg-slate-100 text-slate-600",
  Cancelled: "border-red-200 bg-red-50 text-red-700",
  Unknown: "border-slate-200 bg-white text-slate-500",
};

export default function DiscoverPage() {
  const { session } = useAuth();
  const [data, setData] = useState<DiscoveryResponse | null>(null);
  const [qualification, setQualification] =
    useState<QualificationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [qualifying, setQualifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [reviewDecisions, setReviewDecisions] = useState<Record<string, "Approved" | "Dismissed">>({});
  const [reviewRows, setReviewRows] = useState<Array<{
    candidate_key: string;
    company_name: string;
    location: string;
    supporting_source_ids: string[];
    supporting_source_urls: string[];
    decision: "Approved" | "Dismissed";
  }>>([]);
  const [existingOpportunities,setExistingOpportunities]=useState<Array<{id:string;project_name:string;company_name:string;location?:string;decision?:string;merged_into_review_id?:string|null;matched_project_id?:string|null}>>([]);
  const [saving,setSaving]=useState<string|null>(null);
  const [updated,setUpdated]=useState<Record<string,string>>({});
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user?.id) return;

    const userId = session.user.id;

    async function loadReviewDecisions() {
      const { data, error } = await supabase
        .from("discovery_candidate_reviews")
        .select("candidate_key, company_name, location, supporting_source_ids, supporting_source_urls, decision")
        .eq("user_id", userId);

      if (error) {
        setReviewError(error.message);
        return;
      }

      const next: Record<string, "Approved" | "Dismissed"> = {};
      const rows: Array<{
        candidate_key: string;
        company_name: string;
        location: string;
        supporting_source_ids: string[];
        supporting_source_urls: string[];
        decision: "Approved" | "Dismissed";
      }> = [];

      (data ?? []).forEach((row) => {
        if (row.decision === "Approved" || row.decision === "Dismissed") {
          next[row.candidate_key] = row.decision;
          rows.push({
            candidate_key: row.candidate_key,
            company_name: row.company_name ?? "",
            location: row.location ?? "",
            supporting_source_ids: Array.isArray(row.supporting_source_ids)
              ? row.supporting_source_ids
              : [],
            supporting_source_urls: Array.isArray(row.supporting_source_urls)
              ? row.supporting_source_urls
              : [],
            decision: row.decision,
          });
        }
      });

      setReviewDecisions(next);
      setReviewRows(rows);
    }

    loadReviewDecisions();
    Promise.all([api<typeof existingOpportunities>("projects"),api<typeof existingOpportunities>("reviews")]).then(([p,r])=>setExistingOpportunities([...p.map(x=>({...x,id:"project:"+x.id})),...r.filter(x=>x.decision==="Approved"&&!x.merged_into_review_id&&!x.matched_project_id).map(x=>({...x,id:"review:"+x.id}))])).catch(()=>{});
  }, [session?.user?.id]);

  async function runDiscovery() {
    if (!session?.access_token) return;

    setLoading(true);
    setError(null);
    setAiError(null);
    setQualification(null);

    try {
      const response = await fetch("/api/opportunity-discovery", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = (await response.json()) as DiscoveryResponse;

      if (!response.ok) {
        setError(
          payload.error ??
            "Live opportunity discovery is temporarily unavailable."
        );
        setData(null);
        return;
      }

      setData(payload);
      setLoading(false);
      if(payload.results.length)await qualifyWithAI(payload.results);
    } catch {
      setError(
        "Live opportunity discovery is temporarily unavailable. Your existing opportunity data is still safe."
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  async function qualifyWithAI(results:DiscoveryResult[]) {
    if (!session?.access_token || !results.length) return;

    setQualifying(true);
    setAiError(null);

    try {
      const response = await fetch("/api/opportunity-qualification", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ results }),
      });

      const payload = (await response.json()) as QualificationResponse;

      if (!response.ok) {
        setAiError(
          payload.error ??
            "AI qualification is temporarily unavailable. You can still review the live signals manually."
        );
        setQualification(null);
        return;
      }

      setQualification(payload);
    } catch {
      setAiError(
        "AI qualification is temporarily unavailable. You can still review the live signals manually."
      );
      setQualification(null);
    } finally {
      setQualifying(false);
    }
  }

  const grouped = useMemo(() => {
    if (!data) return [];

    const laneOrder = [
      "Pipeline & Midstream",
      "Facilities & Processing",
      "Thermal & Oil Sands",
      "LNG & Gas Processing",
      "General Capital Projects",
    ];

    return laneOrder.map((lane) => ({
      lane,
      items: data.results.filter((item) => item.lane === lane),
    }));
  }, [data]);

  function candidateKey(candidate: Candidate) {
    return [
      candidate.project_name,
      candidate.company_name,
      candidate.location,
    ]
      .join("|")
      .toLowerCase()
      .replace(/[^a-z0-9|]+/g, "-");
  }

  function candidateSourceUrls(candidate: Candidate) {
    return candidate.supporting_source_ids
      .map((sourceId) => sourceById.get(sourceId)?.url)
      .filter((url): url is string => Boolean(url))
      .map((url) => {
        try {
          const parsed = new URL(url);
          parsed.hash = "";
          parsed.search = "";
          return parsed.toString().replace(/\/$/, "");
        } catch {
          return url;
        }
      });
  }

  function suggestedMatch(candidate:Candidate){
    if(candidate.existing_match_id)return candidate.existing_match_id;
    const matches=existingOpportunities.filter(x=>potentialMatch(x,candidate));
    return matches.length===1?matches[0].id:undefined;
  }
  function matchHref(id:string){return "/opportunities/"+(id.startsWith("review:")?"discovery-"+id.slice(7):id.slice(8))}
  function decisionForCandidate(candidate: Candidate) {
    const key=candidateKey(candidate);
    if(updated[key])return "Approved";
    const direct=reviewDecisions[key];
    if(direct==="Dismissed")return direct;
    const urls=candidateSourceUrls(candidate);
    const row=reviewRows.find(r=>r.candidate_key===key);
    return direct==="Approved"&&row&&urls.every(u=>row.supporting_source_urls.includes(u))?"Approved":undefined;
  }

  async function saveDecision(candidate:Candidate,decision:"Approved"|"Dismissed",target?:string){
    if(!session?.user?.id||saving)return;
    const key=candidateKey(candidate);
    if(target&&!window.confirm("Confirm that this evidence refers to the same project. Existing project details and pursuit status will be retained."))return;
    setSaving(key);setReviewError(null);
    try{
      const urls=candidateSourceUrls(candidate);
      const saved=await api<{id:string}>("reviews","POST",{...candidate,candidate_key:key,supporting_source_urls:urls,decision,match_target:target});
      if(target)setUpdated(old=>({...old,[key]:target}));
      else if(decision==="Approved")setExistingOpportunities(old=>[...old.filter(x=>x.id!=="review:"+saved.id),{id:"review:"+saved.id,project_name:candidate.project_name,company_name:candidate.company_name,location:candidate.location,decision:"Approved"}]);
      setReviewDecisions(old=>({...old,[key]:decision}));
      setReviewRows(old=>[...old.filter(x=>x.candidate_key!==key),{candidate_key:key,company_name:candidate.company_name,location:candidate.location,supporting_source_ids:candidate.supporting_source_ids,supporting_source_urls:urls,decision}]);
    }catch(e){setReviewError(e instanceof Error?e.message:"Unable to save review.")}
    finally{setSaving(null)}
  }

  function evidenceLabel(source: DiscoveryResult) {
    const title = source.title.trim();
    const dateOnly = /^(?:[A-Z]+\s+\d{1,2},\s+\d{4}|\d{4}-\d{2}-\d{2})$/i.test(title);

    if (!dateOnly) return title;

    try {
      const hostname = new URL(source.url).hostname.replace(/^www\./, "");
      return `${hostname} source`;
    } catch {
      return "View supporting source";
    }
  }

  const sourceById = useMemo(() => {
    return new Map((data?.results ?? []).map((item) => [item.source_id, item]));
  }, [data]);

  return (
    <RequireAuth>
      <main className="min-h-screen text-slate-900">
        <WorkspaceNav />

        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-10">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
                  Live market intelligence
                </p>
                <h1 className="mt-2 text-4xl font-black tracking-[-0.03em] text-slate-950">
                  Opportunity Discovery
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                  Search public market sources and qualify potential capital projects for your review in one step.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {data && aiError && (
                  <button
                    onClick={() => qualifyWithAI(data.results)}
                    disabled={qualifying || loading}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {qualifying ? "Qualifying signals…" : "Retry qualification"}
                  </button>
                )}
                <button
                  onClick={() => runDiscovery()}
                  disabled={loading || qualifying || !session}
                  className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Searching market sources…" : qualifying ? "Qualifying opportunities…" : "Discover opportunities"}
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-6 py-8">
          {error && (
            <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <strong>Discovery unavailable:</strong> {error}
            </div>
          )}

          {reviewError && (
            <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <strong>Unable to save review decision:</strong> {reviewError}
            </div>
          )}

          {aiError && (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <strong>AI qualification unavailable:</strong> {aiError}
              <p className="mt-1 text-amber-800">
                The live discovery results below are still available for manual review.
              </p>
            </div>
          )}

          {!data && !loading && !error && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-xl text-blue-700">
                ⌕
              </div>
              <h2 className="mt-5 text-xl font-bold text-slate-950">
                Ready to scan for live opportunities
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
                EPCMst will search focused market categories and return current
                external evidence for AI qualification.
              </p>
            </div>
          )}

          {loading && (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
              <div className="text-sm font-bold text-slate-900">
                Scanning live project sources…
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Searching pipelines, facilities, thermal, LNG, and broader capital-project activity.
              </p>
            </div>
          )}

          {data && !loading && (
            <>
              <div className="mb-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Market categories
                  </p>
                  <p className="mt-2 text-3xl font-black text-slate-950">{data.lane_count}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Signals identified
                  </p>
                  <p className="mt-2 text-3xl font-black text-slate-950">{data.result_count}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Last scan
                  </p>
                  <p className="mt-2 text-sm font-bold text-slate-950">
                    {new Date(data.generated_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {qualification && (
                <section className="mb-8 overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-sm">
                  <div className="flex flex-col justify-between gap-3 border-b border-blue-100 bg-blue-50/60 px-6 py-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
                        Qualified opportunities
                      </p>
                      <h2 className="mt-1 text-2xl font-black text-slate-950">
                        {qualification.candidate_count} potential {qualification.candidate_count === 1 ? "opportunity" : "opportunities"} identified
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">
                      Human approval required
                    </span>
                  </div>

                  {qualification.candidates.length === 0 ? (
                    <div className="px-6 py-8 text-sm text-slate-500">
                      The AI did not find enough evidence to recommend a project candidate from this scan.
                    </div>
                  ) : (
                    <div className="grid gap-4 p-5 lg:grid-cols-2">
                      {qualification.candidates.map((candidate, index) => (
                        <article
                          key={`${candidate.project_name}-${index}`}
                          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${confidenceClasses[candidate.confidence]}`}>
                              {candidate.confidence} confidence
                            </span>
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-700">
                              {candidate.trigger_type}
                            </span>
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${statusClasses[candidate.project_status]}`}>
                              {candidate.project_status}
                            </span>
                          </div>

                          <h3 className="mt-4 text-xl font-black text-slate-950">
                            {candidate.project_name}
                          </h3>
                          <p className="mt-1 text-sm font-semibold text-slate-600">
                            {candidate.company_name} · {candidate.location}
                          </p>

                          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                              {candidate.project_type}
                            </span>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                              {candidate.likely_stage}
                            </span>
                          </div>

                          <div className="mt-5">
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                              Commercial relevance
                            </p>
                            <p className="mt-2 text-sm leading-6 text-slate-700">
                              {candidate.why_it_matters}
                            </p>
                          </div>

                          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                              Recommended next action
                            </p>
                            <p className="mt-1 text-sm font-semibold leading-6 text-slate-800">
                              {candidate.recommended_next_action}
                            </p>
                          </div>

                          <div className="mt-5">
                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                              Supporting evidence
                            </p>
                            <div className="mt-2 space-y-2">
                              {candidate.supporting_source_ids.map((sourceId) => {
                                const source = sourceById.get(sourceId);
                                if (!source) return null;

                                return (
                                  <a
                                    key={sourceId}
                                    href={source.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 hover:border-blue-200 hover:bg-blue-50"
                                  >
                                    {evidenceLabel(source)} →
                                  </a>
                                );
                              })}
                            </div>
                          </div>

                          {suggestedMatch(candidate)&&<div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Potential existing opportunity</p><p className="mt-1">{candidate.match_reason??"A similar project is already in your portfolio. Confirm its identity before updating."}</p><Link href={matchHref(suggestedMatch(candidate)!)} target="_blank" rel="noreferrer" className="mt-2 inline-block font-bold underline">Compare existing intelligence brief ↗</Link></div>}
                          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                            {decisionForCandidate(candidate)==="Approved"?<div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm font-semibold text-slate-700"><span>{updated[candidateKey(candidate)]?"Intelligence updated":"Added to Opportunities"}</span><Link href={updated[candidateKey(candidate)]?matchHref(updated[candidateKey(candidate)]):"/opportunities"} className="text-blue-700">View opportunity →</Link></div>:<>
                              <button type="button" disabled={!!saving} onClick={()=>saveDecision(candidate,"Approved",suggestedMatch(candidate))} className="flex-1 rounded-lg bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{saving===candidateKey(candidate)?"Saving…":suggestedMatch(candidate)?"Update existing opportunity":"Add to Opportunities"}</button>
                              {suggestedMatch(candidate)&&<button type="button" disabled={!!saving} onClick={()=>{if(window.confirm("Confirm this is a distinct project, not the suggested match."))void saveDecision(candidate,"Approved")}} className="rounded-lg border border-slate-300 px-3 py-3 text-sm font-semibold text-slate-700">Add as separate</button>}
                              <button type="button" disabled={!!saving||decisionForCandidate(candidate)==="Dismissed"} onClick={()=>saveDecision(candidate,"Dismissed")} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-bold text-slate-600 disabled:opacity-50">{decisionForCandidate(candidate)==="Dismissed"?"Dismissed":"Dismiss"}</button>
                            </>}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {qualifying && (
                <div className="mb-8 rounded-2xl border border-blue-200 bg-blue-50 p-8 text-center">
                  <p className="font-bold text-blue-950">
                    AI is qualifying the strongest project signals…
                  </p>
                  <p className="mt-2 text-sm text-blue-700">
                    Checking whether the evidence supports distinct capital-project candidates.
                  </p>
                </div>
              )}

              <details className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" open={!!aiError||undefined}>
                <summary className="cursor-pointer font-bold text-blue-700">View supporting market intelligence ({data.result_count} sources)</summary>
                <p className="my-4 text-sm text-slate-500">Browse the underlying search results by market category.</p>
              <div className="space-y-6">
                {grouped.map(({ lane, items }) => (
                  <section
                    key={lane}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                          Market category
                        </p>
                        <h2 className="mt-1 text-xl font-bold text-slate-950">{lane}</h2>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                        {items.length}
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <div className="px-6 py-8 text-sm text-slate-400">
                        No signals returned in this category.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {items.map((item) => {
                          const meta = sourceMeta[item.source_type];

                          return (
                            <article key={item.url} className="px-6 py-5">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${meta.classes}`}>
                                      {meta.label}
                                    </span>
                                    {item.date && (
                                      <span className="text-xs font-medium text-slate-400">
                                        {item.date}
                                      </span>
                                    )}
                                  </div>

                                  <h3 className="mt-3 text-base font-bold text-slate-950">
                                    {item.title}
                                  </h3>
                                  {item.snippet && (
                                    <p className="mt-2 text-sm leading-6 text-slate-600">
                                      {item.snippet}
                                    </p>
                                  )}
                                </div>

                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="shrink-0 text-sm font-bold text-blue-700 hover:text-blue-800"
                                >
                                  Open source →
                                </a>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                ))}
              </div>
              </details>
            </>
          )}
        </div>
      </main>
    </RequireAuth>
  );
}
