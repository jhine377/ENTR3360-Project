import {supabase} from "@/lib/supabase";
export async function workspaceOwner():Promise<string>{
 const {data,error}=await supabase.rpc("workspace_owner_id");
 if(error||typeof data!=="string")throw new Error("Unable to resolve workspace membership.");
 return data;
}
