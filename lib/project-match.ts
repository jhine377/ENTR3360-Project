export function normalizeCompany(s:string){return s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ")}
function normalizedName(s:string){return normalizeCompany(s).replace(/\b(expansion|project|development)\b/g," ").replace(/\s+/g," ").trim()}
export function potentialMatch(a:{project_name:string;company_name:string},b:{project_name:string;company_name:string}){
 const x=normalizedName(a.project_name),y=normalizedName(b.project_name);
 return !!x&&!!y&&normalizeCompany(a.company_name)===normalizeCompany(b.company_name)&&x===y;
}
