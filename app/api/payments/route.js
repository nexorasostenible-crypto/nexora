import {createClient} from '@supabase/supabase-js';
import {createHash,randomUUID} from 'node:crypto';
const prices={Emprende:19900,Business:49900,Pro:99900};
const reply=(data,status=200)=>Response.json(data,{status});
async function auth(req){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return null;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
 const {data:{user}}=await client.auth.getUser(token);
 if(!user)return null;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXORA_SUPABASE_ACCESS_KEY;
 if(!key)return null;
 return {user,db:createClient(url,key,{auth:{persistSession:false}})};
}
export async function GET(req){
 const a=await auth(req);if(!a)return reply({error:'Sesión o configuración de servidor no disponible'},401);
 const {data,error}=await a.db.from('sandbox_payment_orders').select('reference,plan,amount_in_cents,status,created_at,transaction_id').eq('owner_id',a.user.id).order('created_at',{ascending:false}).limit(50);
 return error?reply({error:'No se pudo consultar historial'},500):reply({orders:data});
}
export async function POST(req){
 if(process.env.VERCEL_ENV!=='preview')return reply({error:'Sandbox solo en preview'},403);
 const a=await auth(req);if(!a)return reply({error:'Sesión o configuración de servidor no disponible'},401);
 const publicKey=process.env.WOMPI_PUBLIC_KEY||'', secret=process.env.WOMPI_INTEGRITY_SECRET||'';
 if(!publicKey.startsWith('pub_test_')||!secret.startsWith('test_integrity_'))return reply({error:'Credenciales Sandbox requeridas'},503);
 const input=await req.json().catch(()=>null);
 if(!Object.hasOwn(prices,input?.plan||''))return reply({error:'Plan inválido'},400);
 const reference='NXTEST-'+randomUUID(),amount=prices[input.plan]*100;
 const {error}=await a.db.from('sandbox_payment_orders').insert({reference,owner_id:a.user.id,plan:input.plan,amount_in_cents:amount});
 if(error)return reply({error:'No se pudo crear orden'},500);
 const signature=createHash('sha256').update(reference+amount+'COP'+secret).digest('hex');
 const params=new URLSearchParams({'public-key':publicKey,currency:'COP','amount-in-cents':String(amount),reference,'signature:integrity':signature});
 return reply({reference,checkout:'https://checkout.wompi.co/p/?'+params.toString()});
}

export async function PATCH(req){
 if(process.env.VERCEL_ENV!=='preview')return reply({error:'Solo Sandbox'},403);
 const a=await auth(req);if(!a)return reply({error:'Sesión no disponible'},401);
 const input=await req.json().catch(()=>null),id=input?.transactionId;
 if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(id))return reply({error:'Identificador inválido'},400);
 const key=process.env.WOMPI_PUBLIC_KEY||'';
 if(!key.startsWith('pub_test_'))return reply({error:'Sandbox no configurado'},503);
 const response=await fetch('https://sandbox.wompi.co/v1/transactions/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key},cache:'no-store',signal:AbortSignal.timeout(10000)}).catch(()=>null);
 if(!response?.ok)return reply({error:'No se pudo verificar en Wompi'},502);
 const t=(await response.json()).data;
 const {data:o}=await a.db.from('sandbox_payment_orders').select('*').eq('reference',t?.reference||'').eq('owner_id',a.user.id).maybeSingle();
 if(!o||t.id!==id||t.currency!=='COP'||t.amount_in_cents!==o.amount_in_cents||!['PENDING','APPROVED','DECLINED','ERROR','VOIDED'].includes(t.status))return reply({error:'Transacción no corresponde a una orden propia'},400);
 if(o.status==='APPROVED'&&t.status!=='VOIDED')return reply({status:o.status});
 const {error}=await a.db.from('sandbox_payment_orders').update({status:t.status,transaction_id:id,verified_at:new Date().toISOString()}).eq('reference',o.reference).eq('owner_id',a.user.id).eq('status',o.status);
 return error?reply({error:'No se pudo registrar'},500):reply({status:t.status});
}
