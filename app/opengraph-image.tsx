import {ImageResponse} from "next/og";
export const size={width:1200,height:630};
export const contentType="image/png";
export default function OpenGraphImage(){
 return new ImageResponse(<div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",justifyContent:"center",background:"#020617",color:"#ffffff",padding:80}}>
 <div style={{display:"flex",fontSize:28,color:"#93c5fd",fontWeight:700,letterSpacing:4}}>EPCMst · OPPORTUNITY INTELLIGENCE</div>
 <div style={{display:"flex",fontSize:78,fontWeight:800,lineHeight:1.08,marginTop:42,maxWidth:1000}}>Find the signal before the RFP.</div>
 <div style={{display:"flex",fontSize:30,color:"#cbd5e1",marginTop:32}}>Discover · Evaluate · Prioritize</div>
 <div style={{display:"flex",fontSize:24,color:"#93c5fd",marginTop:48}}>Early-stage capital project intelligence</div>
 </div>,size);
}
