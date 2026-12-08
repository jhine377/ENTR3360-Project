"use client";


import WorkspaceNav from "@/components/WorkspaceNav";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import RequireAuth from "@/components/RequireAuth";
import {api} from "@/lib/workspace-client";
import { useAuth } from "@/context/AuthContext";

type Project = {
  id: string;
  project_name: string;
  company_name: string;
  country: string;
  region: string;
  project_type: string;
  lifecycle_stage: string;
  budget_status: string;
  data_origin: string;
};

type Signal = {
  project_id: string;
  signal_type: string;
  signal_title: string;
  signal_date: string;
};

type ProjectWithSignal = Project & {latest_signal:string;href:string;pursuit_status:string;reviewed_at:string;next_action?:string};
type Review={id:string;candidate_key:string;project_name:string;company_name:string;location:string;project_type:string;likely_stage:string;project_status:string;decision:string;matched_project_id:string|null;merged_into_review_id:string|null;pursuit_status:string;reviewed_at:string;trigger_type:string;recommended_next_action:string};
type Pursuit={project_id:string;pursuit_status:string};

export default function Home() {
  const { user } = useAuth();
  const [reviews,setReviews]=useState<Review[]>([]);
  const [referenceCount,setReferenceCount]=useState(0);
  const [projects, setProjects] = useState<ProjectWithSignal[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const [p,s,r,t]=await Promise.all([api<Project[]>("projects"),api<Signal[]>("signals"),api<Review[]>("reviews"),api<Pursuit[]>("pursuits")]);
        const approved=r.filter(x=>x.decision==="Approved");
        const roots=approved.filter(x=>!x.matched_project_id&&!x.merged_into_review_id);
        setReviews(approved);setReferenceCount(p.length);setSignals(s);
        setProjects([...p.map(x=>({...x,latest_signal:s.find(y=>y.project_id===x.id)?.signal_title??"No signal recorded",href:"/opportunities/"+x.id,pursuit_status:t.find(y=>y.project_id===x.id)?.pursuit_status??"Not pursuing",reviewed_at:""})),...roots.map(x=>({id:x.id,project_name:x.project_name,company_name:x.company_name,region:x.location,country:"",project_type:x.project_type,lifecycle_stage:x.likely_stage,budget_status:"Not confirmed",data_origin:x.candidate_key?.startsWith("manual:")?"Manual Entry":"Approved Discovery",latest_signal:x.candidate_key?.startsWith("manual:")?"Manual entry":x.trigger_type,href:"/opportunities/discovery-"+x.id,pursuit_status:x.pursuit_status,reviewed_at:x.reviewed_at,next_action:x.recommended_next_action}))]);
      } catch(e){setError(e instanceof Error?e.message:"Unable to load opportunities.");}
      finally{setLoading(false);}
    }

    loadDashboard();
  }, [user]);

  const pursued=projects.filter(p=>p.pursuit_status!=="Not pursuing");
  const live=projects.filter(p=>p.data_origin==="Approved Discovery");
  const metrics = useMemo(() => {
    const earlyStages = ["Discovery", "Early Planning", "Feasibility", "Regulatory & Environmental","Budget / Sanction","FEED / Engineering"];
    return [
      { label: "Total opportunities", value: projects.length, note: "Unique project records" },
      { label: "Early stage", value: projects.filter(p=>earlyStages.includes(p.lifecycle_stage)).length, note: "Before procurement" },
      { label: "My pursuits", value: projects.filter(p=>p.pursuit_status!=="Not pursuing").length, note: "Personally tracked" },
      { label: "New discoveries", value: projects.filter(p=>p.data_origin==="Approved Discovery").length, note: "Standalone approved discoveries" },
    ];
  }, [projects]);
  const featuredProjects=useMemo(()=>{
    const rank:Record<string,number>={"Active Pursuit":5,Outreach:4,Researching:3,Monitoring:2,Saved:1};
    return [...projects].filter(p=>p.pursuit_status!=="Not pursuing").sort((a,b)=>(rank[b.pursuit_status]??0)-(rank[a.pursuit_status]??0)||b.reviewed_at.localeCompare(a.reviewed_at)).slice(0,5);
  },[projects]);
  return (
    <RequireAuth>
      <main className="min-h-screen text-slate-900">
        <WorkspaceNav />

        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-10 md:py-12">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
                  Business development intelligence
                </div>
                <h1 className="text-4xl font-black tracking-[-0.03em] text-slate-950 md:text-5xl">
                  Find the signal before the RFP.
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
                  Surface early-stage capital projects, assess project momentum, and identify the right time for commercial pursuit.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link href="/opportunities" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50">
                  Opportunities
                </Link>
                <Link href="/discover" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700">
                  Live discovery →
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-6 py-8">
          <div className="mb-8 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
            <p><span className="font-bold">Data transparency.</span> The portfolio combines {loading?"existing":referenceCount} reference and demonstration projects with approved live discoveries. Verify source evidence before acting.</p>
            <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-amber-700">Mixed data sources</span>
          </div>

          {loading && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 shadow-sm">
              Loading opportunity intelligence…
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              <strong>Unable to load dashboard:</strong> {error}
            </div>
          )}

          {!loading && !error && (
            <>
              <section className="mb-8">
                <div className="mb-4 flex items-end justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Portfolio pulse</p>
                    <h2 className="mt-1 text-xl font-bold text-slate-950">Opportunity portfolio overview</h2>
                  </div>
                  <span className="text-xs font-medium text-slate-500">Canada & United States</span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {metrics.map((metric) => (
                    <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="mb-5 h-1 w-10 rounded-full bg-blue-600" />
                      <p className="text-sm font-semibold text-slate-500">{metric.label}</p>
                      <div className="mt-2 flex items-end justify-between gap-4">
                        <p className="text-4xl font-black tracking-tight text-slate-950">{metric.value}</p>
                        <p className="text-right text-xs text-slate-400">{metric.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
                <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Priority review</p>
                      <h2 className="mt-1 text-xl font-bold text-slate-950">My priority pursuits</h2>
                    </div>
                    <Link href="/opportunities" className="text-sm font-semibold text-blue-700 hover:text-blue-800">
                      View opportunities →
                    </Link>
                  </div>

                  <div className="divide-y divide-slate-100">{featuredProjects.length===0&&<div className="p-6 text-sm text-slate-600">No personal pursuits yet. Approve a discovery or track an existing opportunity to get started.</div>}
                    {featuredProjects.map((project) => (
                      <Link
                        key={project.id}
                        href={project.href}
                        className="group block px-6 py-5 hover:bg-slate-50"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-bold text-slate-950 group-hover:text-blue-700">{project.project_name}</h3>
                              {project.data_origin === "Approved Discovery" && <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold uppercase text-blue-700">Discovery</span>}{project.data_origin === "Public Reference" && (
                                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">Public</span>
                              )}
                            </div>
                            <p className="mt-1 text-sm text-slate-500">{project.company_name} · {[project.region,project.country].filter(Boolean).join(", ")}</p>
                            <p className="mt-3 text-sm text-slate-700">
                              <span className="font-semibold">{project.next_action?"Suggested next action:":"Latest signal:"}</span> {project.next_action??project.latest_signal}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap gap-2">
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{project.project_type}</span>
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{project.pursuit_status}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl bg-slate-950 p-6 text-white shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-300">Commercial activity</p>
                  <h2 className="mt-2 text-2xl font-bold">Your pursuit breakdown</h2>
                  <p className="mt-2 text-sm text-slate-300">Track the progress of your opportunities.</p>
                  <div className="mt-6 space-y-4">{["Saved","Monitoring","Researching","Outreach","Active Pursuit"].map(status=>{const count=pursued.filter(p=>p.pursuit_status===status).length;return <div key={status}><div className="flex justify-between text-sm"><span>{status}</span><span className="font-bold">{count}</span></div><div className="mt-2 h-2 rounded-full bg-white/10"><div className="h-2 rounded-full bg-blue-400" style={{width:(pursued.length?count/pursued.length*100:0)+"%"}}/></div></div>})}</div>
                  <div className="mt-6 border-t border-white/15 pt-4 text-sm text-slate-300"><p>{signals.length} recorded project signals</p><p className="mt-2">{reviews.filter(r=>!r.candidate_key?.startsWith("manual:")).length} approved discovery reviews across {live.length} standalone discoveries and attached intelligence</p></div>
                </section>
              </div>

              <footer className="mt-10 border-t border-slate-200 py-6 text-xs text-slate-400">
                EPCMst · Opportunity Intelligence
              </footer>
            </>
          )}
        </div>
      </main>
    </RequireAuth>
  );
}
