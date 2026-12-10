import {createClient} from '@supabase/supabase-js';
import {createHash,timingSafeEqual} from 'node:crypto';
export async function POST(req){
 const out=(status)=>Response.json({ok:status===200},{status});
 if(process.env.VERCEL_ENV!=='preview')return out(403);
 const secret=process.env.WOMPI_EVENTS_SECRET||'',pub=process.env.WOMPI_PUBLIC_KEY||'';
 if(!secret.startsWith('test_events_')||!pub.startsWith('pub_test_'))return out(503);
 const e=await req.json().catch(()=>null);
 if(e?.event!=='transaction.updated'||e.environment!=='test')return out(400);
 const props=e.signature?.properties, checksum=e.signature?.checksum;
 if(!Array.isArray(props)||!props.length||props.length>20||typeof checksum!=='string'||! /^[a-fA-F0-9]{64}$/.test(checksum)||!Number.isSafeInteger(e.timestamp))return out(400);
 const values=props.map(p=>typeof p==='string'?p.split('.').reduce((v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined,e.data):undefined);
 if(values.some(v=>!['string','number','boolean'].includes(typeof v)))return out(400);
 const expected=createHash('sha256').update(values.join('')+e.timestamp+secret).digest();
 if(!timingSafeEqual(expected,Buffer.from(checksum,'hex')))return out(401);
 const id=e.data?.transaction?.id;
 if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(id))return out(400);
 const r=await fetch('https://sandbox.wompi.co/v1/transactions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+pub},cache:'no-store',signal:AbortSignal.timeout(10000)}).catch(()=>null);
 if(!r?.ok)return out(502);
 const t=(await r.json()).data;
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.NEXORA_SUPABASE_ACCESS_KEY,{auth:{persistSession:false}});
 const {data:o,error:readError}=await db.from('sandbox_payment_orders').select('*').eq('reference',t?.reference||'').maybeSingle();
 if(readError)return out(500);
 if(!o)return out(200);
 if(t.id!==id||t.currency!=='COP'||t.amount_in_cents!==o.amount_in_cents||!['PENDING','APPROVED','DECLINED','ERROR','VOIDED'].includes(t.status))return out(400);
 if(o.status==='APPROVED'&&t.status!=='VOIDED')return out(200);
 const {error}=await db.from('sandbox_payment_orders').update({status:t.status,transaction_id:id,verified_at:new Date().toISOString()}).eq('reference',o.reference).eq('status',o.status);
 return out(error?500:200);
}
