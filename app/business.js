'use client';
import {useState} from 'react';
import {BriefcaseBusiness, Sprout, Rocket, Building2, ChartNoAxesCombined, Check} from 'lucide-react';
const plans=[
{name:'Free',price:0,icon:Sprout,features:['1 organización','5 consultas IA al mes','Diagnóstico y simulador básico']},
{name:'Emprende',price:19900,icon:Rocket,features:['30 consultas IA al mes','5 proyectos','Escanea y ahorra','Informes básicos']},
{name:'Business',price:49900,icon:BriefcaseBusiness,features:['100 consultas IA al mes','5 usuarios y 20 proyectos','Agua, energía y residuos','Alertas e informes de impacto']},
{name:'Pro',price:99900,icon:ChartNoAxesCombined,features:['300 consultas IA al mes','15 usuarios y 5 sedes','Analítica avanzada','Soporte prioritario']},
{name:'Enterprise',price:null,icon:Building2,features:['Capacidad según contrato','Integraciones personalizadas','Adaptación organizacional','Acompañamiento especializado']}];
const money=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
export default function Business({organizations=[],session}){
const [counts,setCounts]=useState([0,0,0,0,0]);const [enterprise,setEnterprise]=useState(500000);
const total=plans.reduce((sum,p,i)=>sum+counts[i]*(p.price??enterprise),0);
return <div className="panel" style={{display:'grid',gap:20}}>
<section style={{padding:20,border:'1px solid #a77956',borderRadius:18,background:'linear-gradient(125deg,#38251b,#171b13)'}}><BriefcaseBusiness size={32}/><h2>Tu sostenibilidad. Tu crecimiento.</h2><p>Convierte recursos en ahorro, oportunidades de negocio e impacto sostenible.</p><small>Modelo comercial propuesto · Acceso gratuito permanente disponible.</small></section>
<h2>Planes y precios</h2><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,220px),1fr))',gap:12}}>{plans.map(p=><article key={p.name} style={{border:'1px solid #997052',borderRadius:16,padding:18,background:'#241e19'}}><p.icon size={25}/><h3>{p.name}</h3><strong style={{fontSize:24,color:'#efbf98'}}>{p.price===null?'A medida':money(p.price)}</strong>{p.price!==null&&<small> / mes</small>}<ul style={{listStyle:'none',padding:0}}>{p.features.map(f=><li key={f} style={{display:'flex',gap:8,margin:'10px 0'}}><Check size={17} style={{flexShrink:0,color:'#a5c76b'}}/>{f}</li>)}</ul>{p.price===0&&<small>Sin vencimiento por tiempo</small>}</article>)}</div>
<h2>Simulador comercial</h2><p>Proyecta ingresos brutos hipotéticos. No representa ventas reales.</p><div className="fields">{plans.map((p,i)=><label key={p.name}>{p.name} · clientes<input type="number" min="0" max="100000" value={counts[i]} onChange={e=>setCounts(old=>old.map((v,j)=>j===i?Math.max(0,Math.min(100000,Number(e.target.value)||0)):v))}/></label>)}<label>Tarifa Enterprise estimada (COP)<input type="number" min="0" value={enterprise} onChange={e=>setEnterprise(Math.max(0,Number(e.target.value)||0))}/></label></div><div className="result-grid"><article><h3>Mensual</h3><strong>{money(total)}</strong></article><article><h3>Anual</h3><strong>{money(total*12)}</strong></article></div>
<h2>Organizaciones existentes</h2>{!session?<p>Inicia sesión para consultar tus organizaciones.</p>:<><p>{organizations.length} organizaciones en tu espacio.</p>{organizations.map(o=><article className="record" key={o.initiativeId}><strong>{o.organization.name}</strong><p>{o.organization.commercial ? 'Plan: '+o.organization.commercial.plan+' · '+o.organization.commercial.modules.length+' módulos configurados' : 'Licencia comercial aún no asignada'}</p></article>)}</>}
<p>Los planes son una propuesta. La contratación, cobros, licencias y límites de uso todavía no están activos. Los accesos existentes no cambian.</p></div>;
}