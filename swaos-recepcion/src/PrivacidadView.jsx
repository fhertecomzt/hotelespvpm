import React, { useEffect } from "react";
import { Link } from "react-router-dom";

export default function PrivacidadView() {
  useEffect(() => {
    document.title = "SWAOS | Aviso de Privacidad";
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 py-12 px-4 sm:px-6 lg:px-8 font-sans transition-colors">
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-800 shadow-xl rounded-3xl p-8 sm:p-12 border border-slate-200 dark:border-slate-700">
        <div className="flex justify-between items-center mb-8 border-b border-slate-100 dark:border-slate-700 pb-6">
          <div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Aviso de Privacidad
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-semibold mt-1 uppercase tracking-wider">
              Plataforma Operativa SWAOS
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 italic">
              Última actualización: [01/12/2026]
            </p>
          </div>
          <Link
            to="/"
            className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 shrink-0"
          >
            <span>🔙</span> Volver
          </Link>
        </div>

        <div className="prose prose-slate dark:prose-invert max-w-none text-sm sm:text-base leading-relaxed space-y-6">
          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              1. Definición de Roles
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Para efectos de la Ley Federal de Protección de Datos Personales
              en Posesión de los Particulares (LFPDPPP),{" "}
              <strong>EL EMPLEADOR</strong> (la empresa, comercio o institución
              que contrata el servicio) actúa como el{" "}
              <strong>"Responsable"</strong> del tratamiento de los datos
              personales de sus colaboradores. <strong>SWAOS</strong> actúa
              única y exclusivamente como el <strong>"Encargado"</strong> del
              tratamiento de dichos datos para fines operativos y conforme a las
              instrucciones del Responsable.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              2. Obligaciones del Encargado (SWAOS)
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Como proveedor de la infraestructura tecnológica, nos
              comprometemos a:
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1 font-medium text-slate-600 dark:text-slate-300">
              <li>
                Tratar los datos personales únicamente conforme a las
                instrucciones documentadas o configuradas por el Responsable y
                para el funcionamiento estricto del sistema.
              </li>
              <li>
                Aplicar medidas de seguridad administrativas, técnicas y físicas
                razonables (incluyendo cifrado de contraseñas, transmisión
                protegida por tokens JWT y controles de acceso por rol/permiso)
                para proteger la información contra daño, pérdida, alteración o
                acceso no autorizado.
              </li>
              <li>
                No comercializar ni transferir datos personales a terceros con
                fines de lucro o publicidad. El uso de proveedores de
                infraestructura en la nube (hosting, respaldo o entrega de
                contenido) se realiza bajo esquemas de subencargo operativo y
                confidencialidad, salvo requerimiento de autoridad competente.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              3. Consentimiento Biométrico y Alternativa Operativa
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Las fotografías del rostro y, en su caso, las plantillas o
              descriptores biométricos constituyen datos personales sensibles.
              Corresponde al <strong>Responsable</strong> informar y recabar el
              consentimiento expreso de cada colaborador antes de activar la
              verificación facial. Cuando el colaborador no otorgue su
              consentimiento, revoque su autorización o exista una contingencia
              técnica, la empresa podrá habilitar métodos alternativos de
              registro (como NIP o clave validada en el sistema, con
              trazabilidad de origen).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              4. Información Recopilada de los Colaboradores
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Por instrucción del Responsable, la plataforma puede procesar:
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1 font-medium text-slate-600 dark:text-slate-300">
              <li>
                Identificadores internos, nombre, correo o datos de contacto
                laboral y rol operativo.
              </li>
              <li>
                Horarios, tolerancias, días de descanso, incidencias, permisos y
                comunicados internos.
              </li>
              <li>
                Registros de asistencia (entradas, salidas, método de registro y
                coordenadas/geocerca al momento de checar, cuando esté
                habilitada).
              </li>
              <li>
                Fotografías de referencia y, si el cliente activa el módulo
                biométrico, plantillas o vectores derivados para verificación.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              5. Conservación, Baja y Auditoría
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Los registros de asistencia y su historial de correcciones se
              conservan bajo los criterios operativos y legales definidos por el
              Responsable (por ejemplo, para cumplimiento laboral o fiscal).
              Cuando un colaborador causa baja o se solicita la supresión de su
              biometría, se desactiva su acceso y se eliminan o anonimizan sus
              datos biométricos conforme a la política del Responsable y los
              plazos técnicos de respaldo.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              6. Derechos ARCO y Revocación
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              El ejercicio de los derechos de Acceso, Rectificación, Cancelación
              y Oposición (ARCO), así como la revocación del consentimiento
              frente al empleador, debe gestionarse directamente ante el área de
              Recursos Humanos o administración del <strong>Responsable</strong>
              . Para dudas técnicas sobre la infraestructura o seguridad del
              sistema, el contacto de soporte de SWAOS es{" "}
              <a
                href="mailto:[soporte@hotelpvpm.swaos.com.mx / Soporte]"
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
              >
                [soporte@hotelpvpm.swaos.com.mx / Soporte]
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              7. Tecnologías de Rastreo (LocalStorage y Cookies)
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              SWAOS utiliza almacenamiento local del navegador (
              <code className="text-xs bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-mono">
                LocalStorage
              </code>
              ) estrictamente para mantener la sesión autenticada y preferencias
              técnicas de interfaz. No se emplean cookies publicitarias de
              terceros ni rastreo de navegación externo a la plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
              8. Datos de Uso del Sitio y la Aplicación
            </h2>
            <p className="font-medium text-slate-600 dark:text-slate-300">
              Al acceder a la web o aplicaciones, pueden registrarse de forma
              técnica dirección IP, tipo de navegador y sistema operativo,
              identificadores de dispositivo, marcas de tiempo y métricas de
              diagnóstico para prevenir abusos y mantener la estabilidad del
              servicio.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
