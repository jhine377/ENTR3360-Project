import {supabase} from "@/lib/supabase";
export async function api<T>(path:string,method="GET",body?:unknown):Promise<T>{
 const {data:{session}}=await supabase.auth.getSession();
 if(!session)throw new Error("Sign in required.");
 const response=await fetch("/api/"+path,{method,headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const payload=await response.json();
 if(!response.ok)throw new Error(payload.error||"Request failed.");
 return payload.data as T;
}
