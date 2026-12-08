import {workspace,unauthorized,bad,result,stages} from "@/lib/workspace-api";
export async function GET(req:Request){const ctx=await workspace(req);if(!ctx)return unauthorized();const {data,error}=await ctx.db.from("discovery_candidate_reviews").select("*").eq("user_id",ctx.ownerId).order("reviewed_at",{ascending:false});return result(data,error);}
export async function POST(req:Request){const ctx=await workspace(req);if(!ctx)return unauthorized();const b=await req.json();if(!["Approved","Dismissed"].includes(b.decision))return bad("Invalid decision.");const fields=["candidate_key","project_name","company_name","location","project_type","likely_stage","project_status","confidence","trigger_type","why_it_matters","recommended_next_action"];if(typeof b.candidate_key==="string"&&b.candidate_key.startsWith("manual:"))return bad("Use Add Opportunity for manual entries.");if(fields.some(k=>typeof b[k]!=="string"||!b[k].trim()||b[k].length>10000))return bad("Invalid candidate.");const urls=Array.isArray(b.supporting_source_urls)?[...new Set(b.supporting_source_urls.filter((u:unknown)=>typeof u==="string"&&/^https?:\/\//i.test(u)))].slice(0,20):[];if(!urls.length)return bad("Evidence required.");const row=Object.fromEntries(fields.map(k=>[k,b[k]]));
const {data:prior,error:priorError}=await ctx.db.from("discovery_candidate_reviews").select("*").eq("user_id",ctx.ownerId).eq("candidate_key",b.candidate_key).maybeSingle();
if(priorError)return result(null,priorError);
let link:Record<string,unknown>={};
if(b.match_target!==undefined){
 if(b.decision!=="Approved"||typeof b.match_target!=="string")return bad("Invalid match target.");
 const [kind,id]=b.match_target.split(":");
 if(kind==="project"){
 const {data:p,error}=await ctx.db.from("projects").select("id").eq("id",id).single();if(error||!p)return bad("Matching project no longer exists.");
 if(prior?.id&&prior.merged_into_review_id)return bad("This evidence already belongs to another opportunity.");
 link={matched_project_id:id,merged_into_review_id:null};
 }else if(kind==="review"){
 const {data:t,error}=await ctx.db.from("discovery_candidate_reviews").select("*").eq("id",id).eq("user_id",ctx.ownerId).eq("decision","Approved").is("merged_into_review_id",null).is("matched_project_id",null).single();
 if(error||!t)return bad("Matching opportunity is no longer available.");
 if(prior?.id===id){
 const {data,error}=await ctx.db.from("discovery_candidate_reviews").update({supporting_source_urls:[...new Set([...(t.supporting_source_urls??[]),...urls])],reviewed_at:new Date().toISOString()}).eq("id",id).eq("user_id",ctx.ownerId).select().single();return result(data,error);
 }
 if(prior?.id&&!prior.merged_into_review_id&&!prior.matched_project_id&&prior.decision==="Approved")return bad("This discovery already exists as an opportunity. Consolidate it in Opportunities.");
 link={merged_into_review_id:id,matched_project_id:null};
 }else return bad("Invalid match target.");
}
if(prior?.decision==="Approved"&&b.decision==="Dismissed")return bad("This evidence has already been approved.");
const mergedUrls=[...new Set([...(prior?.supporting_source_urls??[]),...urls])];const {data,error}=await ctx.db.from("discovery_candidate_reviews").upsert({...row,...link,user_id:ctx.ownerId,decision:b.decision,supporting_source_urls:mergedUrls,supporting_source_ids:Array.isArray(b.supporting_source_ids)?b.supporting_source_ids.slice(0,20):[],reviewed_at:new Date().toISOString()},{onConflict:"user_id,candidate_key"}).select().single();return result(data,error);}