'use client';

import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Building2, ChartNoAxesCombined, ClipboardList, GraduationCap, Handshake, Leaf, Activity, Sun, Waves } from 'lucide-react';

const kinds = ['Empresa', 'Gran empresa', 'Mediana empresa', 'Pequeña empresa', 'Microempresa', 'Emprendimiento', 'Negocio informal', 'Comercio', 'Restaurante', 'Escuela o colegio', 'Universidad', 'Hostal u hotel', 'Organización agrícola', 'Hogar o vivienda', 'Fundación o asociación', 'Entidad pública', 'Otra organización'];
const initial = { name: '', type: kinds[0], location: '', representative: '', email: '', website: '', cover: '', emblem: '', environmentalGoal: '', activity: '', resources: '', constraints: '', budget: '', operatingScale: '', registrationStatus: '', businessNit: '', chamber: '' };

export async function resizeImage(file, emblem) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Usa JPG, PNG o WebP, hasta 8 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const size = emblem ? 240 : 1280;
    const ratio = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/webp', .75);
    if (!result.startsWith('data:image/webp;base64,') || result.length > 300000) throw new Error('La imagen es muy pesada. Prueba con una más pequeña.');
    return result;
  } finally {
    bitmap.close();
  }
}

import CommercialConfig, {defaultCommercial} from './commercial-config';

export function OrganizationForm({ current, draft, onDraft, onSave, onCancel, allowDocument }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  const fields = { ...initial, ...current?.organization, ...draft };
  const [commercial,setCommercial]=useState(()=>defaultCommercial(current?.organization));
  const [documentNumber, setDocumentNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);

  const [documents, setDocuments] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const labels = {name:'Nombre',type:'Tipo',location:'Ubicación',activity:'Actividad',resources:'Recursos',constraints:'Restricciones',budget:'Presupuesto',operatingScale:'Escala operativa',environmentalGoal:'Meta ambiental'};
  async function characterize() {
    setAnalysis(null); setAnalysisError('');
    if (!documents.length || documents.length > 5 || documents.reduce((n,f)=>n+f.size,0)>2500000) {setAnalysisError('Selecciona hasta cinco archivos, máximo 2,5 MB en total.');return;}
    setAnalyzing(true);
    try {
      const form = new FormData();
      documents.forEach(file=>form.append('documents',file));
      const response = await fetch('/api/caracterizacion',{method:'POST',body:form});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error);
      setAnalysis(data.fields);
    } catch(e){setAnalysisError(e.message || 'No se pudo analizar.');}
    finally{setAnalyzing(false);}
  }
  function change(event) {
    const { name, value } = event.target;
    onDraft({ [name]: value });
  }

  async function image(event, key) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(value => value + 1);
    try {
      const data = await resizeImage(file, key === 'emblem');
      onDraft({ [key]: data });
    } catch (failure) {
      setError(failure.message || 'No se pudo abrir la imagen.');
    } finally {
      setUploading(value => value - 1);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(Object.keys(initial).map(key => [key, fields[key].trim()]));
    if (!data.name) {
      setError('Escribe el nombre de la organización o del hogar.');
      return;
    }
    if (data.website && !/^https?:\/\//i.test(data.website)) {
      setError('El enlace del sitio web debe empezar por https:// o http://.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave({...data,commercial}, documentNumber.trim());
    } catch (failure) {
      setError(failure.message || 'No se pudo guardar la ficha.');
    } finally {
      setBusy(false);
    }
  }

  return <dialog ref={dialogRef} className="organization-dialog" aria-labelledby="organization-dialog-title" onCancel={event=>{event.preventDefault();if(!busy && !analyzing)onCancel();}}><form className="organization-form" onSubmit={submit}>
    <header className="organization-dialog-header"><h2 id="organization-dialog-title">{current ? 'Editar organización o espacio' : 'Registrar organización o espacio'}</h2><button type="button" className="secondary" aria-label="Cerrar ventana" disabled={busy || analyzing} onClick={onCancel}>×</button></header>
    <p>Solo el nombre y el tipo son obligatorios. No necesitas NIT, matrícula mercantil ni documentos para usar REBUSKA. Puedes completar los demás datos más adelante.</p>
    <div className="organization-dialog-body"><details className="organization-optional"><summary>✨ Caracterización inteligente con IA (opcional)</summary>
      <p>Adjunta documentos para sugerir datos de la ficha. Los archivos se envían al proveedor de IA para analizarlos; no se guardan en la ficha. Elimina datos personales y confidenciales antes de subirlos.</p>
      <label>Documentos de caracterización<input type="file" multiple accept=".pdf,.docx,.xlsx,.txt,.csv,.md,image/jpeg,image/png,image/webp" disabled={analyzing} onChange={event=>{setDocuments(Array.from(event.target.files || []));setAnalysis(null);}} /></label>
      <small>Hasta cinco archivos, 2,5 MB en total. PDF, Word (.docx), Excel (.xlsx), TXT, CSV, MD e imágenes.</small>
      <div className="project-actions"><button className="secondary" type="button" disabled={analyzing || !documents.length} onClick={characterize}>{analyzing?'Analizando…':'Analizar y caracterizar con IA'}</button></div>
      {analysisError && <p role="alert" className="error">{analysisError}</p>}
      {analysis && <div><h4>Revisa las sugerencias antes de aplicarlas</h4>
        {Object.keys(analysis).length===0 && <p>No se identificaron datos suficientes.</p>}
        {Object.entries(analysis).map(([key,item])=><div key={key}><strong>{labels[key]}</strong><p>{item.value}</p><small>Fuente sugerida: {item.source}</small><div className="project-actions"><button type="button" className="secondary" onClick={()=>{onDraft({[key]:item.value});setAnalysis(previous=>Object.fromEntries(Object.entries(previous).filter(([k])=>k!==key)));}}>Aplicar este dato</button></div></div>)}
        <button type="button" className="secondary" onClick={()=>setAnalysis(null)}>Descartar sugerencias restantes</button>
      </div>}
    </details>
    <div className="fields">
      <label>Nombre<input name="name" value={fields.name} onChange={change} maxLength={150} required /></label>
      <label>Tipo de organización o espacio<select name="type" value={fields.type} onChange={change} required>
        {kinds.map(kind => <option key={kind}>{kind}</option>)}
      </select></label>
      <label>Municipio, departamento y ubicación<input name="location" value={fields.location} onChange={change} maxLength={150} /></label>
      <label>Enlace de su sitio web (opcional)<input name="website" type="url" value={fields.website} onChange={change} maxLength={300} placeholder="https://…" /></label>
    </div>
    <CommercialConfig value={commercial} onChange={setCommercial} type={fields.type}/>
    <details><summary>Registro empresarial (opcional, solo si aplica)</summary>
    <div className="fields">
      <label>Situación declarada<select name="registrationStatus" value={fields.registrationStatus} onChange={change}><option value="">Sin declarar</option><option value="registrada">Registrada, pendiente de consulta</option><option value="no formalizada">No formalizada</option><option value="no aplica">No aplica</option></select></label>
      <label>NIT de persona jurídica (opcional)<input name="businessNit" value={fields.businessNit} onChange={change} maxLength={25} /></label>
      <label>Cámara de Comercio<input name="chamber" value={fields.chamber} onChange={change} maxLength={150} /></label>
      <a href="https://www.rues.org.co/" target="_blank" rel="noreferrer">Consultar registro oficial en RUES</a>
      <small>Datos declarados, no constituyen certificación ni verificación automática.</small>
    </div>
    </details>
    <details className="organization-optional"><summary>Contexto operativo y territorial (opcional)</summary>
    <p>Estos datos permiten adaptar las soluciones a tu realidad. No incluyas información personal ni confidencial.</p>
    <div className="fields">
      <label>Actividad, procesos y escala<textarea name="activity" value={fields.activity} onChange={change} maxLength={1000} placeholder="Actividad principal, tamaño, población atendida, entorno rural o urbano" /></label>
      <label>Recursos disponibles<textarea name="resources" value={fields.resources} onChange={change} maxLength={1000} placeholder="Personal, infraestructura, materiales, presupuesto disponible" /></label>
      <label>Presupuesto disponible (opcional)<input name="budget" value={fields.budget} onChange={change} maxLength={150} placeholder="Ej. $200.000 COP al mes"/></label><label>Escala operativa (opcional)<input name="operatingScale" value={fields.operatingScale} onChange={change} maxLength={200} placeholder="Ej. 3 personas, 50 unidades por semana"/></label><label>Restricciones y condiciones locales<textarea name="constraints" value={fields.constraints} onChange={change} maxLength={1000} placeholder="Acceso a servicios, transporte, clima observado, horarios, límites técnicos o financieros" /></label>
    </div>
    </details><details><summary>Datos del representante o responsable (opcional)</summary>
    <p>Estos datos son para la administración del registro.</p>
    <div className="fields">
      <label>Nombre del representante legal o responsable<input name="representative" value={fields.representative} onChange={change} maxLength={150} /></label>
      <label>Correo del representante legal o responsable<input name="email" type="email" value={fields.email} onChange={change} maxLength={254} /></label>
      <label>Cédula del representante legal (opcional)<input type="password" autoComplete="off" inputMode="numeric" value={documentNumber} maxLength={30}
        disabled={!allowDocument} onChange={event => setDocumentNumber(event.target.value)} /></label>
    </div>
    {!allowDocument && <small>Inicia sesión para guardar la cédula de forma privada. Puedes registrar el espacio sin ella.</small>}
    {current && allowDocument && <small>Para cambiar la cédula, escribe la nueva. Si dejas el campo vacío, se conserva la registrada.</small>}
    </details>
    <details className="organization-optional"><summary>Imagen del portal y meta ambiental (opcional)</summary>
    <div className="fields">
      {[['cover', 'Imagen de portada'], ['emblem', 'Logo, escudo o imagen de la organización']].map(([key, label]) => <div key={key}>
        <label>{label} (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => void image(event, key)} /></label>
        {fields[key] && <div className="organization-image-preview"><img src={fields[key]} alt={label} />
          <button className="secondary" type="button" onClick={() => onDraft({ [key]: '' })}>Quitar imagen</button>
        </div>}
      </div>)}
      <label>Meta ambiental (opcional)<textarea name="environmentalGoal" maxLength={1000} value={fields.environmentalGoal} onChange={change} placeholder="Ej. Reducir los restos de comida que van a la basura." /></label>
    </div>
    </details>
    {error && <p className="error" role="alert">{error}</p>}
    </div><div className="project-actions organization-dialog-footer">
      <button className="primary" disabled={busy || uploading > 0 || analyzing}>{busy ? 'Guardando…' : uploading ? 'Preparando imagen…' : 'Guardar organización'}</button>
      <button className="secondary" type="button" onClick={onCancel}>Cancelar</button>
    </div>
  </form></dialog>;
}

export function OrganizationCard({ space, href, onOpen, projectCount = 0, demo = false, compact = false }) {
  const parts = <>
    <div className={`space-card-cover${space.type === 'Escuela o colegio' ? ' school-cover' : ''}`}>
      {space.cover && <img src={space.cover} alt="" />}
      <div className="space-card-identity">
        <div className="organization-emblem">
          {space.emblem ? <img src={space.emblem} alt={`Escudo o logo de ${space.name}`} /> : demo ? <HotelCrest /> : <SpaceCrest type={space.type} />}
        </div>
        <div>
          <span className="space-card-label">{demo ? 'Demostración' : space.type}</span>
          <strong className="space-card-name">{space.name}</strong>
          {space.location && <span className="space-card-location">{space.location}</span>}
        </div>
      </div>
    </div>
    {compact ? <div className="space-card-compact-count"><ClipboardList size={15} aria-hidden="true" /> {projectCount} {projectCount === 1 ? 'proyecto' : 'proyectos'}</div>
      : <div className="space-card-mini" aria-hidden="true">
      <div className="space-card-mini-tabs"><span>Resumen</span><span>Necesidades</span><span>Seguimiento</span></div>
      <div className="space-card-mini-panels">
        <div><ClipboardList size={15} /><span>{demo ? 'Restos de comida' : 'Proyectos'}</span><strong>{demo ? '1 proyecto' : `${projectCount} ${projectCount === 1 ? 'proyecto' : 'proyectos'}`}</strong></div>
        {demo ? <div><Activity size={15} /><span>Avance de la meta</span><strong>70 %</strong><span className="space-card-progress" /></div>
          : <div><Leaf size={15} /><span>Meta ambiental</span><strong>{space.environmentalGoal || 'Por definir'}</strong></div>}
      </div>
    </div>}
    <span className="space-card-action">{demo ? 'Abrir hotel de prueba' : 'Abrir espacio'} <ArrowRight size={17} aria-hidden="true" /></span>
  </>;
  return href ? <a className="space-card" aria-label={`Abrir hotel de prueba: ${space.name}`} href={href}>{parts}</a>
    : <button type="button" className={compact ? "space-card space-card-compact" : "space-card"} aria-label={`Abrir espacio: ${space.name}`} onClick={onOpen}>{parts}</button>;
}

function SpaceCrest({ type }) {
  const Icon = type === 'Escuela o colegio' ? GraduationCap : Building2;
  return <span className="hotel-crest" role="img" aria-label="Escudo provisional">
    <span className="hotel-crest-inner space-crest-inner"><Icon size={20} aria-hidden="true" /></span>
  </span>;
}

function HotelCrest() {
  return <span className="hotel-crest" role="img" aria-label="Escudo ficticio del Hotel Bahía Circular">
    <span className="hotel-crest-inner"><Sun size={15} aria-hidden="true" /><Waves size={19} aria-hidden="true" /></span>
  </span>;
}

export function OrganizationPortal({ item, projects, onNew, onEdit, portalLink, standalone, onMetricSelect }) {
  const [copied, setCopied] = useState(false);
  const { organization: space } = item;
  const allies = projects.reduce((sum, project) => sum + (project.connections?.length || 0), 0);
  const simulations = projects.reduce((sum, project) => sum + (project.simulations?.length || 0), 0);
  const progress = projects.reduce((sum, project) => sum + (project.progress?.length || 0), 0);

  async function copy() {
    try {
      await navigator.clipboard.writeText(portalLink);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return <section className="organization-portal">
    <div className="organization-cover">
      {space.cover && <img className="organization-cover-image" src={space.cover} alt="" />}
      <div className="organization-identity">
        <div className="organization-emblem">{space.emblem ? <img src={space.emblem} alt={`Identidad de ${space.name}`} /> : space.demo ? <HotelCrest /> : <SpaceCrest type={space.type} />}</div>
        <div><h2>{space.name}</h2><p>{[space.type, space.location].filter(Boolean).join(' · ')}</p></div>
      </div>
    </div>
    <div className="project-actions">
      {onNew && <button className="primary" onClick={onNew}>Registrar una necesidad</button>}
      {onEdit && <button className="secondary" onClick={onEdit}>{standalone ? 'Editar banner y escudo' : 'Editar ficha e imágenes'}</button>}
      {space.website && <a href={space.website} target="_blank" rel="noreferrer">Sitio web</a>}
    </div>
    {!standalone && <details>
      <summary>Enlace al portal</summary>
      <div className="fields">
        <label>Enlace directo<input readOnly value={portalLink} onFocus={event => event.target.select()} /></label>
        <button className="secondary" onClick={copy}>{copied ? 'Enlace copiado' : 'Copiar enlace'}</button>
        <a href={portalLink} target="_blank" rel="noreferrer">Abrir portal</a>
      </div>
      <p>Este enlace abre el espacio con acceso de administración. El acceso para miembros de la organización se habilitará con invitaciones.</p>
    </details>}
    <div className="organization-metrics">
      {[
        {Icon:ClipboardList,count:projects.length,label:'Necesidades',tab:'Buscar'},
        {Icon:Handshake,count:allies,label:'Aliados',tab:'Conectar'},
        {Icon:ChartNoAxesCombined,count:simulations,label:'Simulaciones',tab:'Simular'},
        {Icon:Activity,count:progress,label:'Avances',tab:'Monitorear'},
      ].map(({Icon,count,label,tab}) => {
        const content = <><Icon size={20} aria-hidden="true" /><strong>{count}</strong><span>{label}</span></>;
        return onMetricSelect
          ? <button type="button" className="secondary organization-metric-link" key={tab} onClick={()=>onMetricSelect(tab)}>{content}</button>
          : <div key={tab}>{content}</div>;
      })}
    </div>
    {space.environmentalGoal && <p className="organization-goal"><Leaf size={19} aria-hidden="true" /><span><strong>Meta ambiental.</strong> {space.environmentalGoal}</span></p>}
  </section>;
}
