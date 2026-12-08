"use client";


import WorkspaceNav from "@/components/WorkspaceNav";
import ProjectIntelligence from "@/components/ProjectIntelligence";
import Link from "next/link";
import {api} from "@/lib/workspace-client";
import {workspaceOwner} from "@/lib/workspace-owner";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import RequireAuth from "@/components/RequireAuth";
import { useAuth } from "@/context/AuthContext";
import SaveOpportunityButton from "@/components/SaveOpportunityButton";

type Project = {
  id: string;
  project_name: string;
  company_name: string;
  country: string;
  region: string;
  project_type: string;
  lifecycle_stage: string;
  budget_status: string;
  description: string | null;
  data_origin: string;
};

type Signal = {
  id: string;
  signal_type: string;
  signal_title: string;
  signal_description: string | null;
  signal_date: string;
  source_type: string;
  source_url: string | null;
};

type Contact = {
  id: string;
  contact_name: string;
  role_title: string;
  organization: string;
  involvement_status: string | null;
  data_origin: string;
};

type ApprovedReview = { id:string; candidate_key:string; project_name:string; company_name:string; location:string; project_type:string; likely_stage:string; project_status:string; confidence:string; trigger_type:string; why_it_matters:string; recommended_next_action:string; supporting_source_urls:string[]; reviewed_at:string; decision:string; matched_project_id:string|null; merged_into_review_id:string|null; pursuit_status:string };
const pursuitStages=["Saved","Monitoring","Researching","Outreach","Active Pursuit"];
const lifecycleStages = [
  "Discovery",
  "Early Planning",
  "Feasibility",
  "Regulatory & Environmental",
  "Budget / Sanction",
  "FEED / Engineering",
  "Procurement / RFP",
  "Execution",
];

export default function OpportunityBrief() {
  const params = useParams();
  const id = params.id as string;

  const { user } = useAuth();

  const [refreshIntelligence,setRefreshIntelligence]=useState(0);
  const [enrichment,setEnrichment]=useState<Array<{id:string;candidate_key?:string;why_it_matters:string;recommended_next_action:string;supporting_source_urls:string[];reviewed_at:string}>>([]);
  useEffect(()=>{if(!user||!id||id.startsWith("discovery-"))return;api<Array<{id:string;decision:string;matched_project_id:string;why_it_matters:string;recommended_next_action:string;supporting_source_urls:string[];reviewed_at:string}>>("reviews").then(rows=>setEnrichment(rows.filter(r=>r.decision==="Approved"&&r.matched_project_id===id))).catch(()=>setEnrichment([]))},[user,id,refreshIntelligence]);
  const [live,setLive]=useState<ApprovedReview|null>(null);
  const [stageError,setStageError]=useState("");
  const [stageBusy,setStageBusy]=useState(false);
  async function updateLiveStage(status:string){if(!live)return;setStageBusy(true);setStageError("");try{await api("discovery-pursuit","PATCH",{id:live.id,pursuit_status:status});setLive(old=>old?{...old,pursuit_status:status}:old)}catch(e){setStageError(e instanceof Error?e.message:"Unable to update pursuit stage.")}finally{setStageBusy(false)}}
  const [project, setProject] = useState<Project | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [linkedinProfiles, setLinkedinProfiles] = useState<Record<string, string>>({});
  const [linkedinDrafts, setLinkedinDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !id) {
      return;
    }

    async function loadOpportunity() {
      setLoading(true);
      setError(null);
      setLive(null);
      setProject(null);
      setSignals([]);
      setContacts([]);
      if(id.startsWith("discovery-")){
        try{
          const rows=await api<ApprovedReview[]>("reviews");
          const review=rows.find(r=>r.id===id.slice(10)&&r.decision==="Approved");
          if(!review)throw new Error("Approved opportunity not found.");
          if(review.matched_project_id){window.location.replace("/opportunities/"+review.matched_project_id);return}
          if(review.merged_into_review_id){window.location.replace("/opportunities/discovery-"+review.merged_into_review_id);return}
          const related=[review,...rows.filter(r=>r.decision==="Approved"&&r.merged_into_review_id===review.id)];
          setLive(review);
          setProject({id:review.id,project_name:review.project_name,company_name:review.company_name,region:review.location,country:"",project_type:review.project_type,lifecycle_stage:review.likely_stage==="Construction"?"Execution":review.likely_stage,budget_status:"Not confirmed",description:review.why_it_matters,data_origin:review.candidate_key?.startsWith("manual:")?"Manual Entry":"Approved Discovery"});
          setSignals(related.map(r=>({id:r.id,signal_type:r.trigger_type,signal_title:r.project_name+" — "+(r.candidate_key?.startsWith("manual:")?"Manual entry":r.trigger_type),signal_description:r.why_it_matters,signal_date:r.reviewed_at.slice(0,10),source_type:r.candidate_key?.startsWith("manual:")?"Workspace member entry; date is entry date":"AI-assisted discovery; date is review date",source_url:null})));
          setEnrichment(related);
        }catch(e){setError(e instanceof Error?e.message:"Unable to load approved discovery.")}
        finally{setLoading(false)}
        return;
      }

      const { data: projectData, error: projectError } =
        await supabase
          .from("projects")
          .select(
            `
            id,
            project_name,
            company_name,
            country,
            region,
            project_type,
            lifecycle_stage,
            budget_status,
            description,
            data_origin
          `
          )
          .eq("id", id)
          .single();

      if (projectError) {
        setError(projectError.message);
        setLoading(false);
        return;
      }

      const { data: signalData, error: signalError } =
        await supabase
          .from("project_signals")
          .select(
            `
            id,
            signal_type,
            signal_title,
            signal_description,
            signal_date,
            source_type,
            source_url
          `
          )
          .eq("project_id", id)
          .order("signal_date", { ascending: false });

      if (signalError) {
        setError(signalError.message);
        setLoading(false);
        return;
      }

      const { data: contactData, error: contactError } =
        await supabase
          .from("project_contacts")
          .select(
            `
            id,
            contact_name,
            role_title,
            organization,
            involvement_status,
            data_origin
          `
          )
          .eq("project_id", id)
          .order("contact_name", { ascending: true });

      if (contactError) {
        setError(contactError.message);
        setLoading(false);
        return;
      }

      setProject(projectData as Project);
      setSignals((signalData as Signal[]) ?? []);
      setContacts((contactData as Contact[]) ?? []);
      setLoading(false);
    }

    loadOpportunity();
  }, [id, user]);

  useEffect(() => {
    if (!user) return;
    async function loadLinkedinProfiles() {
      let userId:string;try{userId=await workspaceOwner()}catch{return;}
      const { data, error } = await supabase
        .from("user_contact_links")
        .select("contact_id, linkedin_url")
        .eq("user_id", userId);

      if (error) return;

      const profiles: Record<string, string> = {};
      ((data ?? []) as Array<{ contact_id: string; linkedin_url: string }>).forEach(
        (row) => {
          profiles[row.contact_id] = row.linkedin_url;
        }
      );
      setLinkedinProfiles(profiles);
    }

    loadLinkedinProfiles();
  }, [user]);

  async function saveLinkedinProfile(contactId: string) {
    if (!user) return;

    const url = (linkedinDrafts[contactId] ?? "").trim();

    if (!/^https?:\/\/(www\.)?linkedin\.com\/in\//i.test(url)) {
      window.alert("Paste a LinkedIn profile URL that starts with https://www.linkedin.com/in/");
      return;
    }

    const { error } = await supabase
      .from("user_contact_links")
      .upsert(
        {
          user_id: await workspaceOwner(),
          contact_id: contactId,
          linkedin_url: url,
          confirmed_at: new Date().toISOString(),
        },
        { onConflict: "user_id,contact_id" }
      );

    if (error) {
      window.alert("Unable to save this LinkedIn profile yet.");
      return;
    }

    setLinkedinProfiles((current) => ({ ...current, [contactId]: url }));
  }

  async function clearLinkedinProfile(contactId: string) {
    if (!user) return;

    const { error } = await supabase
      .from("user_contact_links")
      .delete()
      .eq("user_id", await workspaceOwner())
      .eq("contact_id", contactId);

    if (error) {
      window.alert("Unable to remove this LinkedIn profile yet.");
      return;
    }

    setLinkedinProfiles((current) => {
      const next = { ...current };
      delete next[contactId];
      return next;
    });
    setLinkedinDrafts((current) => ({ ...current, [contactId]: "" }));
  }

  const currentStageIndex = useMemo(() => {
    if (!project) return -1;
    return lifecycleStages.indexOf(project.lifecycle_stage);
  }, [project]);

  const readiness = useMemo(() => {
    if (!project) {
      return {
        score: 0,
        label: "Monitor",
      };
    }

    let score = 0;

    const signalTypes = signals.map((signal) =>
      signal.signal_type.toLowerCase()
    );

    if (
      [
        "Discovery",
        "Early Planning",
        "Feasibility",
        "Regulatory & Environmental",
        "Budget / Sanction",
        "FEED / Engineering",
      ].includes(project.lifecycle_stage)
    ) {
      score += 1;
    }

    if (project.budget_status === "Approved") {
      score += 1;
    }

    if (contacts.length > 0) {
      score += 1;
    }

    if (
      signalTypes.some(
        (type) =>
          type.includes("regulatory") ||
          type.includes("environmental")
      )
    ) {
      score += 1;
    }

    if (
      signalTypes.some(
        (type) =>
          type.includes("engineering") ||
          type.includes("procurement") ||
          type.includes("commercial")
      )
    ) {
      score += 1;
    }

    if (score >= 4) {
      return {
        score,
        label: "Priority",
      };
    }

    if (score >= 2) {
      return {
        score,
        label: "Emerging",
      };
    }

    return {
      score,
      label: "Monitor",
    };
  }, [project, signals, contacts]);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-CA",
      {
        year: "numeric",
        month: "short",
        day: "numeric",
      }
    );
  }

  return (
    <RequireAuth>
      <main className="min-h-screen text-slate-900">
        <WorkspaceNav />

        <div className="mx-auto max-w-6xl px-6 py-8">
          {loading && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">
              Loading project intelligence...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
              <strong>Unable to load project:</strong> {error}
            </div>
          )}

          {!loading && !error && !project && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <h1 className="text-2xl font-bold">
                Opportunity not found
              </h1>

              <Link
                href="/opportunities"
                className="mt-4 inline-block font-semibold text-blue-700 hover:underline"
              >
                Return to opportunities
              </Link>
            </div>
          )}

          {!loading && !error && project && (
            <>
              {!live&&enrichment.length>0&&<section className="mb-6 rounded-xl border border-blue-200 bg-white p-5"><h2 className="text-xl font-bold">Approved discovery intelligence</h2><p className="mt-1 text-xs text-slate-500">AI-assisted evidence confirmed for this project by an authorized workspace member; original facts are unchanged.</p>{enrichment.map(r=><div key={r.id} className="mt-4 border-t pt-4"><p className="text-sm">{r.why_it_matters}</p><p className="mt-2 text-sm"><strong>Suggested next action:</strong> {r.recommended_next_action}</p></div>)}<div className="mt-3 flex flex-wrap gap-3">{[...new Set(enrichment.flatMap(r=>r.supporting_source_urls??[]))].filter(url=>/^https?:\/\//i.test(url)&&!signals.some(s=>s.source_url===url)).map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer" className="text-sm text-blue-700 underline">New evidence {i+1} ↗</a>)}</div></section>}
              <ProjectIntelligence key={id} id={project.id} kind={live?"review":"project"} existingUrls={[...enrichment.flatMap(r=>r.supporting_source_urls??[]),...signals.flatMap(s=>s.source_url?[s.source_url]:[])]} onAttached={()=>{if(!live){setRefreshIntelligence(x=>x+1);return;}api<ApprovedReview[]>("reviews").then(rows=>{const related=rows.filter(r=>r.decision==="Approved"&&(r.id===project.id||r.merged_into_review_id===project.id));setEnrichment(related);setSignals(related.map(r=>({id:r.id,signal_type:r.trigger_type,signal_title:r.project_name+" — "+(r.candidate_key?.startsWith("manual:")?"Manual entry":r.trigger_type),signal_description:r.why_it_matters,signal_date:r.reviewed_at.slice(0,10),source_type:r.candidate_key?.startsWith("manual:")?"Workspace member entry; date is entry date":"AI-assisted discovery; date is review date",source_url:null})));}).catch(()=>window.location.reload());}}/>
              {/* Dataset notice */}
              <div
                className={`mb-7 rounded-xl border px-5 py-4 text-sm ${
                  project.data_origin === "Public Reference"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-blue-200 bg-blue-50 text-blue-900"
                }`}
              >
                <strong>
                  {live ? (project.data_origin==="Manual Entry"?"Manually added opportunity:":"Approved live discovery:") : project.data_origin === "Public Reference"
                    ? "Public reference project:"
                    : "Synthetic demonstration project:"}
                </strong>{" "}
                {live ? (project.data_origin==="Manual Entry"?"Recorded by a workspace member. Details are unverified; supporting public evidence may be attached through Discovery.":"AI-assisted interpretation of public search evidence, approved within your workspace. Verify project details against the original sources before outreach.") : project.data_origin === "Public Reference"
                  ? "This reference record is a starting point for research; approved discovery updates are shown separately."
                  : "This record was created for demonstration and testing. Names, project details, and associated synthetic personnel should not be treated as live market intelligence."}
              </div>

              {/* Project summary */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm font-bold uppercase tracking-wider text-blue-700">
                        {project.company_name}
                      </p>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          project.data_origin === "Public Reference"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {live ? (project.data_origin==="Manual Entry"?"Manual Entry":"Approved Discovery") : project.data_origin === "Public Reference"
                          ? "Public Reference"
                          : "Synthetic Demo"}
                      </span>
                    </div>

                    <h1 className="mt-3 text-3xl font-black tracking-[-0.03em] text-slate-950 md:text-4xl">
                      {project.project_name}
                    </h1>
                  </div>

                  {live?<div><label className="text-xs font-semibold text-slate-600">Pursuit status<select disabled={stageBusy} value={live.pursuit_status} onChange={e=>updateLiveStage(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 p-2 text-sm">{pursuitStages.map(s=><option key={s}>{s}</option>)}</select></label>{stageError&&<p role="alert" className="mt-2 text-xs text-red-700">{stageError}</p>}</div>:<SaveOpportunityButton projectId={project.id} />}
                </div>

                <p className="mt-3 max-w-4xl leading-7 text-slate-600">
                  {project.description ??
                    "No project description is currently available."}
                </p>

                <div className="mt-6 flex flex-wrap gap-2 text-sm">
                  {[
                    [project.region,project.country].filter(Boolean).join(", "),
                    ...(live && project.data_origin!=="Manual Entry" ? ["AI-assessed status: "+live.project_status,"AI confidence: "+live.confidence] : []),
                    project.project_type,
                    project.lifecycle_stage,
                    `Budget: ${project.budget_status}`,
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Lifecycle */}
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">
                      Project Lifecycle & Pursuit Window
                    </h2>

                    <p className="mt-2 text-sm text-slate-600">
                      Positions the opportunity within a standard
                      capital-project lifecycle to help identify the
                      window before formal procurement.
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">
                    Current: {project.lifecycle_stage}
                  </span>
                </div>

                <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {lifecycleStages.map((stage, index) => {
                    const active = index === currentStageIndex;
                    const previous =
                      currentStageIndex >= 0 &&
                      index < currentStageIndex;

                    return (
                      <div
                        key={stage}
                        className={`rounded-xl border p-4 ${
                          active
                            ? "border-blue-700 bg-blue-50"
                            : previous
                            ? "border-blue-200 bg-slate-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div
                          className={`mb-3 h-2 rounded-full ${
                            active
                              ? "bg-blue-700"
                              : previous
                              ? "bg-blue-300"
                              : "bg-slate-200"
                          }`}
                        />

                        <p
                          className={`text-sm font-semibold ${
                            active
                              ? "text-blue-800"
                              : "text-slate-700"
                          }`}
                        >
                          {stage}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {active
                            ? "Current project position"
                            : previous
                            ? "Prior lifecycle stage"
                            : currentStageIndex<0 ? "Stage not confirmed" : "Future lifecycle stage"}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                    Pursuit Context
                  </p>

                  <p className="mt-2 text-sm leading-6 text-blue-900">
                    Early public signals can create a business
                    development window before a formal RFP is
                    issued. The purpose of this view is to help
                    teams recognize when a project may be moving
                    from monitoring toward active pursuit.
                  </p>
                </div>
              </section>

              {/* Readiness + signals */}
              <div className="mt-6 grid gap-6 lg:grid-cols-[1.7fr_0.8fr]">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold">
                        Opportunity Signal Stack
                      </h2>

                      <p className="mt-2 text-sm text-slate-600">
                        {live?"Workspace entries and approved public evidence. Dates indicate when recorded or reviewed, not when the event occurred.":"Signals collected for this project from the project intelligence database."}
                      </p>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                      {signals.length}{" "}
                      {signals.length === 1
                        ? "signal"
                        : "signals"}
                    </span>
                  </div>

                  {signals.length > 0 ? (
                    <div className="mt-5 divide-y divide-slate-100">
                      {signals.map((signal) => (
                        <div
                          key={signal.id}
                          className="py-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                                  {signal.signal_type}
                                </span>

                                <span className="text-xs text-slate-400">
                                  {formatDate(signal.signal_date)}
                                </span>
                              </div>

                              <h3 className="mt-3 font-semibold text-slate-900">
                                {signal.signal_title}
                              </h3>

                              {signal.signal_description && (
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                  {signal.signal_description}
                                </p>
                              )}

                              <p className="mt-2 text-xs text-slate-500">Source type: {signal.source_type}</p>{signal.source_url&&/^https?:\/\//i.test(signal.source_url)&&<a href={signal.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-blue-700 underline">View original source ↗</a>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                      No project signals are currently stored for
                      this opportunity.
                    </p>
                  )}
                  {live&&<div className="mt-5 border-t border-slate-200 pt-4"><h3 className="font-bold text-slate-900">Supporting sources</h3>{!enrichment.some(r=>r.supporting_source_urls?.length)&&<p className="mt-2 text-sm text-slate-500">No public source attached yet. Use Discovery to find supporting evidence.</p>}<div className="mt-3 flex flex-col gap-2">{[...new Set(enrichment.flatMap(r=>r.supporting_source_urls??[]))].filter(url=>/^https?:\/\//i.test(url)).map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer" className="break-all text-sm font-semibold text-blue-700 underline">Source {i+1} · {url}</a>)}</div></div>}
                </section>

                {/* Readiness */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Opportunity Readiness
                  </p>

                  <h2 className="mt-3 text-3xl font-bold text-slate-900">
                    {readiness.label}
                  </h2>

                  <p className="mt-2 text-sm text-slate-600">
                    {readiness.score} of 5 evidence-based qualification
                    indicators detected.
                  </p>

                  <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{
                        width: `${(readiness.score / 5) * 100}%`,
                      }}
                    />
                  </div>

                  <div className="mt-6 space-y-3 text-sm text-slate-600">
                    <p>
                      This is a transparent preliminary prioritization
                      rule, not an AI-generated score.
                    </p>

                    <p>
                      It considers lifecycle timing, budget status,
                      identified leadership, regulatory/environmental
                      activity, and engineering/commercial signals.
                    </p>
                  </div>
                </section>
              </div>

              {/* Leadership */}
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">
                      Project Leadership & Stakeholders
                    </h2>

                    <p className="mt-2 text-sm text-slate-600">
                      Professional project roles associated with the
                      opportunity.
                    </p>
                  </div>

                  <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                    {contacts.length}{" "}
                    {contacts.length === 1
                      ? "contact"
                      : "contacts"}
                  </span>
                </div>

                {contacts.length > 0 ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold">
                              {contact.contact_name}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-blue-700">
                              {contact.role_title}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                              {contact.organization}
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              contact.data_origin ===
                              "Public Reference"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {contact.data_origin ===
                            "Public Reference"
                              ? "Public"
                              : "Synthetic"}
                          </span>
                        </div>

                        {contact.involvement_status && (
                          <p className="mt-3 text-sm text-slate-500">
                            {contact.involvement_status}
                          </p>
                        )}

                        <div className="mt-4 border-t border-slate-200 pt-4">
                          {linkedinProfiles[contact.id] ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={linkedinProfiles[contact.id]}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl bg-[#0A66C2] px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-blue-900/10 transition hover:-translate-y-0.5 hover:bg-[#004182] hover:shadow-md"
                              >
                                <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-[11px] font-black text-[#0A66C2]">in</span>
                                Open LinkedIn Profile →
                              </a>
                              <button
                                type="button"
                                onClick={() => clearLinkedinProfile(contact.id)}
                                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                              >
                                Change profile
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <a
                                href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
                                  `${contact.contact_name} ${contact.role_title} ${contact.organization}`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl border border-[#0A66C2]/25 bg-[#0A66C2]/5 px-4 py-2.5 text-sm font-bold text-[#0A66C2] shadow-sm transition hover:-translate-y-0.5 hover:border-[#0A66C2]/40 hover:bg-[#0A66C2]/10 hover:shadow-md"
                                aria-label={`Research ${contact.contact_name} on LinkedIn`}
                              >
                                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0A66C2] text-[11px] font-black text-white">in</span>
                                Research on LinkedIn →
                              </a>

                              <div>
                                <label
                                  htmlFor={`linkedin-${contact.id}`}
                                  className="text-xs font-semibold text-slate-500"
                                >
                                  Found the right person? Paste their profile URL:
                                </label>
                                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                                  <input
                                    id={`linkedin-${contact.id}`}
                                    type="url"
                                    value={linkedinDrafts[contact.id] ?? ""}
                                    onChange={(event) =>
                                      setLinkedinDrafts((current) => ({
                                        ...current,
                                        [contact.id]: event.target.value,
                                      }))
                                    }
                                    placeholder="https://www.linkedin.com/in/..."
                                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => saveLinkedinProfile(contact.id)}
                                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                                  >
                                    Confirm profile
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                    No leadership records are currently stored for
                    this opportunity. Identifying project personnel
                    would be a next research step.
                  </p>
                )}
                {live&&<a href={"https://www.linkedin.com/search/results/people/?keywords="+encodeURIComponent(live.company_name+" project engineering")} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">Research potential stakeholders on LinkedIn ↗</a>}
              </section>

              {/* Next Steps */}
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
                <h2 className="text-xl font-bold">
                  Intelligence Interpretation & Next Steps
                </h2>

                <p className="mt-3 text-sm leading-7 text-slate-700">
                  The signal stack should be treated as a starting
                  point for qualification rather than a final pursuit
                  decision. Before outreach, the team should validate
                  current scope, funding, project leadership, timing,
                  and source information.
                </p>

                {live?<div className="mt-4 space-y-3">{enrichment.map(r=><div key={r.id} className="rounded-xl bg-blue-50 p-4"><p className="text-xs font-bold uppercase text-blue-700">{r.candidate_key?.startsWith("manual:")?"Research next step":"AI-suggested commercial action"}</p><p className="mt-2 text-sm text-slate-700">{r.recommended_next_action}</p></div>)}</div>:<p className="mt-3 text-sm leading-7 text-slate-700">Use Discovery to find public signals and attach approved evidence to this project. Automated monitoring and verified stakeholder identification remain future improvements.</p>}
              </section>

              {/* Navigation */}
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/opportunities"
                  className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700"
                >
                  ← Back to opportunities
                </Link>

                <Link
                  href="/dashboard"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                >
                  Dashboard
                </Link>
              </div>

              <footer className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
                EPCMst · Opportunity Intelligence
              </footer>
            </>
          )}
        </div>
      </main>
    </RequireAuth>
  );
}