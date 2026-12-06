# NEXORA

Prototipo privado de economía circular para ECONOVA 2026. Proyecto Next.js independiente.

## Abrir en local

Con Node.js 22 o posterior, instala las dependencias con `npm ci` y ejecuta `npm run dev`. Abre http://127.0.0.1:3000. Para validar la compilación ejecuta `npm run build`.

El botón «Probar un ejemplo» completa el reto turístico. También puedes introducir casos de textiles, agua, empaques o equipos. El motor local combina rutas según los recursos detectados; los casos desconocidos reciben una guía inicial. La API `POST /api/motor` permite habilitar IA generativa desde el servidor. Copia `.env.example` a `.env.local` y asigna una clave exclusiva de NEXORA. Solo con esa configuración se envía el desafío al proveedor de IA.

El simulador utiliza supuestos del usuario y muestra sus fórmulas. El alcance social representa el número de participantes previsto. Los aliados son perfiles por verificar. Los avances quedan en el navegador y las recomendaciones se calculan según la meta y el volumen registrado.

## Infraestructura privada

El repositorio de NEXORA es privado. Las migraciones de Supabase están en `supabase/migrations` y requieren un proyecto dedicado. Para habilitar la sincronización, configura la URL y la clave publicable de ese proyecto, registra al usuario autorizado en Supabase Auth y agrega la URL protegida de Vercel a las redirecciones permitidas. En Monitorear se puede pedir un enlace de acceso para consultar y guardar avances. El registro en la nube usa políticas por usuario. Los avances previos en modo local quedan en el navegador.

Para una vista alojada, vincula únicamente el repositorio privado de NEXORA a un proyecto propio de Vercel y verifica el acceso autenticado a todas sus URL antes de compartirlas. La versión entregada se ejecuta en local y no incluye credenciales ni referencias a proyectos externos.
