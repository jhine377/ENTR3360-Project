import {createClient} from "@supabase/supabase-js";
import {NextResponse} from "next/server";
export async function workspace(request:Request){
 const token=request.headers.get("authorization");
 if(!token?.startsWith("Bearer "))return null;
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:token}}});
 const {data:{user},error}=await db.auth.getUser(token.slice(7));
 if(error||!user)return null;
 const {data:ownerId,error:ownerError}=await db.rpc("workspace_owner_id");
 if(ownerError||typeof ownerId!=="string")return null;
 return {db,user,ownerId};
}
export const unauthorized=()=>NextResponse.json({error:"Sign in required."},{status:401});
export const bad=(error:string,status=400)=>NextResponse.json({error},{status});
export const result=(data:unknown,error:{message:string}|null)=>error?bad(error.message,400):NextResponse.json({data});
export const stages=["Saved","Monitoring","Researching","Outreach","Active Pursuit"];
