'use client';
import {useState} from 'react';
export const legalVersion='2026-12-draft-1';
export default function LegalNotice({session,cloud,accepted,onAccepted}){
 const [open,setOpen]=useState(false),[terms,setTerms]=useState(false),[privacy,setPrivacy]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const required=Boolean(session&&!accepted);
 async function accept(){setBusy(true);setError('');try{const {data,error}=await cloud.auth.updateUser({data:{nexora_legal:{version:legalVersion,terms:true,privacy:true,accepted_at:new Date().toISOString()}}});if(error)throw error;onAccepted(data.user.id);}catch(e){setError(e.message||'No se pudo registrar');}finally{setBusy(false);}}
 return <><button className="secondary" type="button" onClick={()=>setOpen(true)}>Privacidad y condiciones legales</button>
 {(open||required)&&<div role="dialog" aria-modal="true" aria-label="Privacidad y condiciones legales" style={{position:'fixed',inset:0,zIndex:9999,background:'#000b',display:'grid',placeItems:'center',padding:12}}><section className="panel" style={{width:'min(620px,100%)',maxHeight:'90dvh',overflow:'auto'}}>
 <h2>Privacidad y condiciones legales</h2><p>Versión preliminar de pruebas · {legalVersion}. No introducir datos personales reales hasta que se publique la política definitiva.</p>
 <details><summary>Tratamiento de datos y aviso de privacidad</summary><p>Finalidades: gestionar acceso, fichas organizacionales, proyectos, seguimiento y soporte. Los documentos enviados a IA pueden procesarse por proveedores externos; elimina datos personales de terceros, menores y datos sensibles. Puedes conocer, actualizar, rectificar, solicitar prueba de autorización, revocar y solicitar supresión conforme a la Ley 1581 de 2012 y Decreto 1074 de 2015. Identidad, domicilio, teléfono y canal del responsable pendientes de confirmación.</p></details>
 <details><summary>Términos de uso e inteligencia artificial</summary><p>Utiliza información lícita y autorizada. Las sugerencias de IA son orientativas y requieren revisión humana; no certifican resultados ni aliados. No adjuntes información confidencial o de terceros sin autorización. Esta versión es de pruebas, no un servicio comercial definitivo.</p></details>
 {required&&<><label><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/> Acepto los términos de esta versión de pruebas.</label><br/><label><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)}/> Autorizo el tratamiento descrito para la prueba, sin datos personales reales de terceros.</label><div className="project-actions"><button className="primary" disabled={!terms||!privacy||busy} onClick={accept}>Aceptar y continuar</button><button className="secondary" onClick={()=>cloud.auth.signOut()}>No aceptar y cerrar sesión</button></div></>}
 {!required&&<button className="secondary" onClick={()=>setOpen(false)}>Cerrar</button>}{error&&<p role="alert">{error}</p>}
 </section></div>}</>;
}
