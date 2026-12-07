"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthControls from "@/components/AuthControls";
export default function WorkspaceNav() {
  const path = usePathname();
  const links = [["/dashboard","Dashboard"],["/discover","Discovery"],["/opportunities","Opportunities"],["/saved","Saved"]];
  return <header className="bg-slate-950 text-white"><div className="mx-auto max-w-7xl px-4 sm:px-6 py-4">
    <div className="flex items-center justify-between gap-4"><Link href="/dashboard" aria-label="EPCMst dashboard"><img src="/epcmst-logo.png" alt="EPCMst" className="h-10 w-auto object-contain" /></Link><AuthControls /></div>
    <nav aria-label="Workspace navigation" className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">{links.map(([url,label])=><Link key={url} href={url} aria-current={path===url||path.startsWith(url+"/")?"page":undefined} className={path===url||path.startsWith(url+"/")?"text-blue-300":"text-slate-300 hover:text-white"}>{label}</Link>)}<Link href="/privacy" className="text-slate-400 hover:text-white">Privacy</Link></nav>
  </div></header>;
}
