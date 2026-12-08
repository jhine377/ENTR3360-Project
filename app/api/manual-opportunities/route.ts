import {workspace,unauthorized,bad,result} from "@/lib/workspace-api";
const allowedStages=["Discovery","Early Planning","Feasibility","Regulatory & Environmental","Budget / Sanction","FEED / Engineering","Procurement / RFP","Construction","Unknown"];
export async function POST(req:Request){
 const ctx=await workspace(req);if(!ctx)return unauthorized();
 let b:Record<string,unknown>;try{b=await req.json();if(!b||typeof b!=="object"||Array.isArray(b))return bad("Invalid opportunity.");}catch{return bad("Invalid opportunity.");}
 const limits={project_name:180,company_name:180,location:180,project_type:100,likely_stage:100,notes:3000,source_url:2000} as const;
 for(const [key,max] of Object.entries(limits)){if(typeof b[key]!=="string"||String(b[key]).length>max)return bad("Invalid "+key.replaceAll("_"," ")+".");}
 const name=String(b.project_name).trim(),company=String(b.company_name).trim()||"Unknown",location=String(b.location).trim()||"Unknown",type=String(b.project_type).trim(),stage=String(b.likely_stage),notes=String(b.notes).trim(),source=String(b.source_url).trim();
 if(!name||!type||!allowedStages.includes(stage))return bad("Enter a project name, type and valid stage.");
 if(source){try{const u=new URL(source);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error();}catch{return bad("Enter a valid public HTTP or HTTPS source URL.");}}
 const key="manual:"+JSON.stringify([name,company,location].map(s=>s.toLowerCase().replace(/\s+/g," ")));
 const [existing,reference]=await Promise.all([ctx.db.from("discovery_candidate_reviews").select("id,project_name,company_name,location").eq("user_id",ctx.ownerId).eq("decision","Approved").is("merged_into_review_id",null).is("matched_project_id",null),ctx.db.from("projects").select("id,project_name,company_name,region,country")]);
 if(existing.error||reference.error)return bad("Unable to check existing opportunities.",503);
 const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
 const same=(r:{project_name:string;company_name:string})=>norm(r.project_name)===norm(name)&&norm(r.company_name)===norm(company);
 if(existing.data?.some(same)||reference.data?.some(same))return bad("A project with this name and company is already tracked. Search Opportunities before adding another.",409);
 const {data,error}=await ctx.db.from("discovery_candidate_reviews").insert({user_id:ctx.ownerId,candidate_key:key,project_name:name,company_name:company,location,project_type:type,likely_stage:stage,project_status:"Unknown",confidence:"Low",trigger_type:"Other",why_it_matters:notes||"Manually recorded opportunity; details not yet verified.",recommended_next_action:"Verify project details and look for public supporting evidence.",supporting_source_ids:[],supporting_source_urls:source?[source]:[],decision:"Approved",pursuit_status:"Saved"}).select().single();
 return result(data,error);
}
