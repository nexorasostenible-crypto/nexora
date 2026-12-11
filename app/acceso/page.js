import { redirect } from 'next/navigation';
import AccessForm from '../access-form';

export default async function AccessPage({ searchParams }) {
  const { modo, cambio } = await searchParams;
  if (modo === 'primer-acceso' || modo === 'recuperar') return <AccessForm />;
  redirect(cambio === 'confirmado' ? '/cuenta?cambio=confirmado' : '/cuenta');
}
