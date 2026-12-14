import React, { useState, useEffect, useRef } from "react";
import GeneradorQR from "./GeneradorQR";
import Swal from "sweetalert2";
import { alertaToast } from "./utils";
import TablaAsistencias from "./TablaAsistencias";
import PanelAnuncios from "./PanelAnuncios";
import ModalRecetaBlancos from "./ModalRecetaBlancos";
import PanelInventarioBlancos from "./PanelInventarioBlancos";
import { extraerDescriptorDesdeArchivo } from "./descriptorFacial"; 

const API_URL = "/sistema/swaos-api";

const ROLES_COLORES = {
  Superusuario:
    "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-500/40",
  Administrador:
    "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-500/40",
  "Ama de Llaves":
    "bg-pink-100 text-pink-800 border-pink-300 dark:bg-pink-900/40 dark:text-pink-300 dark:border-pink-500/40",
  Recepcion:
    "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-500/40",
  Mantenimiento:
    "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-500/40",
  Camarista:
    "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-500/40",
  Almacenista:
    "bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-500/40",
};

export default function PanelAdmin({ usuarioActual }) {
  const esSuperusuario = usuarioActual?.rol === "Superusuario";
  const esAdmin = usuarioActual?.rol === "Administrador";

  // 🛡️ MOTOR DE VERIFICACIÓN DE PERMISOS
  const tieneAcceso = (permiso) => {
    if (esSuperusuario || esAdmin) return true; // Jefes ven todo
    return usuarioActual?.permisos?.includes(permiso);
  };

  // 🎯 DETERMINAR QUÉ PESTAÑA ABRIR POR DEFECTO
  const [pestaña, setPestaña] = useState(() => {
    if (tieneAcceso("crear_empleado")) return "personal";
    if (esSuperusuario) return "hoteles";
    if (tieneAcceso("gestionar_zonas")) return "zonas";
    if (tieneAcceso("gestionar_habitaciones")) return "habitaciones";
    return "";
  });

  const token = localStorage.getItem("swaos_token");

  // ESTADOS DE LISTADOS DATOS
  const [usuarios, setUsuarios] = useState([]);
  const [hoteles, setHoteles] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [zonas, setZonas] = useState([]);
  const [habitaciones, setHabitaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroHotel, setFiltroHotel] = useState("");
  const [filtroRol, setFiltroRol] = useState("");
  const [filtroEstatus, setFiltroEstatus] = useState("");

  // ESTADOS DE PAGINACIÓN
  const [paginaActual, setPaginaActual] = useState(1);
  const itemsPorPagina = 5;

  const getItemsPaginados = (lista) => {
    const indiceUltimoItem = paginaActual * itemsPorPagina;
    const indicePrimerItem = indiceUltimoItem - itemsPorPagina;
    return lista.slice(indicePrimerItem, indiceUltimoItem);
  };
  const totalPaginas = (lista) => Math.ceil(lista.length / itemsPorPagina);

  // ESTADOS PARA MODALES FORMULARIOS
  const [modalFormulario, setModalFormulario] = useState(false);
  const [modalHotel, setModalHotel] = useState(false);
  const [modalTipo, setModalTipo] = useState(false);
  const [modalZona, setModalZona] = useState(false);
  const [modalHab, setModalHab] = useState(false);

  // Si el usuario escribe o cambia un filtro, regresamos a la página 1 para evitar tablas en blanco
  useEffect(() => {
    setPaginaActual(1);
  }, [busqueda, filtroHotel, filtroRol, filtroEstatus]);

  // DÍAS DE DESCANSO
  const DIAS_SEMANA = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ];
  const [diasDescanso, setDiasDescanso] = useState([]);

  const toggleDiaDescanso = (dia) => {
    setDiasDescanso((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia],
    );
  };

  // CAMPOS FORMULARIO EMPLEADO
  // 1. Creamos la referencia para el primer input (autofocus)
  const primerInputRef = useRef(null);
  const [edicionId, setEdicionId] = useState(0);
  const [nombre, setNombre] = useState("");
  const [primerApellido, setPrimerApellido] = useState("");
  const [segundoApellido, setSegundoApellido] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("Camarista");
  const [hotelIdEmp, setHotelIdEmp] = useState(usuarioActual?.hotel_id || 1);
  const [estatusEmp, setEstatusEmp] = useState("Activo");
  const [hora_entrada, setHoraEntr] = useState("");
  const [hora_salida, setHoraSal] = useState("");
  const [exentoAsistencia, setExentoAsistencia] = useState(0);
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [fechaIngreso, setFechaIngreso] = useState("");

  //CAMPOS: IA Y TOLERANCIA
  const [minutosTolerancia, setMinutosTolerancia] = useState(15);
  const [fotoRostro, setFotoRostro] = useState(null);
  const [fotoRostroPreview, setFotoRostroPreview] = useState(null);

  // CAMPOS FORMULARIO HOTEL CON ALIAS
  const [hotelEditId, setHotelEditId] = useState(0);
  const [nombreHotel, setNombreHotel] = useState("");
  const [aliasHotel, setAliasHotel] = useState("");
  const [direccionHotel, setDireccionHotel] = useState("");
  const [estatusHotel, setEstatusHotel] = useState("Activo");

  //CAMPOS FISCALES Y GEOGRÁFICOS
  const [latitudHotel, setLatitudHotel] = useState("");
  const [longitudHotel, setLongitudHotel] = useState("");
  const [cpHotel, setCpHotel] = useState("");
  const [regimenHotel, setRegimenHotel] = useState("");
  const [correoHotel, setCorreoHotel] = useState("");
  const [razonSocialHotel, setRazonSocialHotel] = useState("");
  const [rfcHotel, setRfcHotel] = useState("");

  // CAMPOS FORMULARIO TIPO DE HABITACIÓN
  const [tipoEditId, setTipoEditId] = useState(0);
  const [nombreTipo, setNombreTipo] = useState("");
  const [hotelIdTipo, setHotelIdTipo] = useState(usuarioActual?.hotel_id || 1);
  const [estatusTipo, setEstatusTipo] = useState("Activo");

  // CAMPOS FORMULARIO ZONA
  const [zonaEditId, setZonaEditId] = useState(0);
  const [nombreZona, setNombreZona] = useState("");
  const [hotelIdZona, setHotelIdZona] = useState(usuarioActual?.hotel_id || 1);
  const [estatusZona, setEstatusZona] = useState("Activo");

  // CAMPOS FORMULARIO HABITACIÓN
  const [habEditId, setHabEditId] = useState(0);
  const [numHab, setNumHab] = useState("");
  const [tipoHab, setTipoHab] = useState("Estándar");
  const [hotelIdHab, setHotelIdHab] = useState(usuarioActual?.hotel_id || 1);
  const [zonaIdHab, setZonaIdHab] = useState(0);

  const [guardando, setGuardando] = useState(false);

  // --- CÁLCULOS DE FECHAS LÍMITE ---
  const hoy = new Date();
  const hoyStr = hoy.toISOString().split("T")[0]; // Ej. "2026-10-18"

  const hace18Anos = new Date();
  hace18Anos.setFullYear(hoy.getFullYear() - 18);
  const maxNacimientoStr = hace18Anos.toISOString().split("T")[0];

  // FILTRO DE JERARQUÍA Y SILOS DEPARTAMENTALES
  const usuariosFiltrados = usuarios.filter((u) => {
    if (esSuperusuario) return true; // El Superusuario ve absolutamente a todos
    if (esAdmin) return u.rol !== "Superusuario"; // El Admin ve a todos menos al Superusuario

    // Reglas para Jefes de Departamento (Mandos Medios con permiso de crear empleados)
    if (usuarioActual?.rol === "Ama de Llaves") {
      return u.rol === "Ama de Llaves" || u.rol === "Camarista";
    }
    if (usuarioActual?.rol === "Recepcion") {
      return u.rol === "Recepcion";
    }
    if (usuarioActual?.rol === "Mantenimiento") {
      return u.rol === "Mantenimiento";
    }

    // Fallback de seguridad: Si alguien más logra entrar, solo se ve a sí mismo
    return u.id === usuarioActual?.id;
  });

  // TRADUCTOR DINÁMICO DE ID A ALIAS DEL HOTEL
  const getHotelLabel = (id) => {
    const h = hoteles.find((item) => Number(item.id) === Number(id));
    if (!h) return `🏨 Hotel ID ${id}`;
    return `🏨 ${h.alias || h.nombre}`;
  };

  // NUEVO ESTADO PARA PERMISOS
  const [permisosEmp, setPermisosEmp] = useState([]);

  // ESTADOS PARA LA RECETA DE BLANCOS POR TIPO DE HABITACIÓN
  const [modalReceta, setModalReceta] = useState(false);
  const [tipoSeleccionadoParaReceta, setTipoSeleccionadoParaReceta] =
    useState(null);

  // Abrir modal y cargar receta desde la API
  const abrirModalRecetaBlancos = (t) => {
    setTipoSeleccionadoParaReceta(t);
    setModalReceta(true);
  };

  // DICCIONARIO DE PERMISOS DISPONIBLES
  const LISTA_PERMISOS = [
    { id: "crear_empleado", label: "Administrar Empleados" },
    { id: "ver_asistencias", label: "⌚ Ver Asistencias y Retardos" },
    { id: "editar_asistencias", label: "⌚ Editar Asistencias y Retardos" },
    { id: "gestionar_hoteles", label: "Administrar Hoteles (SaaS)" },
    { id: "gestionar_zonas", label: "Configurar Zonas y Tipos" },
    { id: "gestionar_habitaciones", label: "Editar Cuartos y QR" },
    { id: "asignar_camaristas", label: "Asignar Zonas (Ama de Llaves)" },
    { id: "ver_inventario", label: "📦 Ver Almacén e Inventario" },
    { id: "gestionar_inventario", label: "➕ Registrar Entradas/Salidas" },
  ];

  // FUNCIÓN PARA MARCAR/DESMARCAR CASILLAS
  const togglePermiso = (permisoId) => {
    setPermisosEmp((prev) =>
      prev.includes(permisoId)
        ? prev.filter((p) => p !== permisoId)
        : [...prev, permisoId],
    );
  };

  // ==========================================
  // 2. AQUÍ DEBE ESTAR LA FUNCIÓN RENDERPAGINACION
  // ==========================================
  const RenderPaginacion = ({ lista }) => {
    const paginas = totalPaginas(lista);
    if (paginas <= 1) return null;

    return (
      <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 gap-4">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
          Mostrando del {paginaActual * itemsPorPagina - itemsPorPagina + 1} al{" "}
          {Math.min(paginaActual * itemsPorPagina, lista.length)} de{" "}
          {lista.length} registros
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
            disabled={paginaActual === 1}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Anterior
          </button>

          <div className="flex items-center gap-1 hidden sm:flex">
            {[...Array(paginas)].map((_, i) => (
              <button
                key={i}
                onClick={() => setPaginaActual(i + 1)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                  paginaActual === i + 1
                    ? "bg-indigo-600 text-white shadow-md border-indigo-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <button
            onClick={() => setPaginaActual((p) => Math.min(paginas, p + 1))}
            disabled={paginaActual === paginas}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Siguiente
          </button>
        </div>
      </div>
    );
  };

  const cargarTodo = (mostrarSpinner = true) => {
    if (mostrarSpinner) setCargando(true);

    const urlUser = `${API_URL}/obtener_usuarios.php?hotel_id=0&rol_solicitante=${usuarioActual?.rol || ""}`;
    const urlInv = `${API_URL}/gestion_inventario.php?accion=leer_todo&hotel_id=0`;

    // 🔴 CREAMOS LAS OPCIONES CON EL TOKEN
    const opcionesAuth = {
      headers: { Authorization: `Bearer ${token}` },
    };

    Promise.all([
      fetch(urlUser, opcionesAuth).then((r) => r.json()), // 🔴 PASAMOS LAS OPCIONES AQUÍ
      fetch(urlInv, opcionesAuth).then((r) => r.json()), // 🔴 Y AQUÍ
    ])
      .then(([dataUser, dataInv]) => {
        if (dataUser.success) setUsuarios(dataUser.usuarios || []);
        if (dataInv.success) {
          setHoteles(dataInv.hoteles || []);
          setTipos(dataInv.tipos_habitacion || []);
          setZonas(dataInv.zonas || []);
          setHabitaciones(dataInv.habitaciones || []);
        }
        setCargando(false);
      })
      .catch((err) => {
        console.error("Error al cargar plataforma:", err);
        setCargando(false);
      });
  };

  // 1. EFECTO PARA CARGAR DATOS
  useEffect(() => {
    cargarTodo();
  }, [usuarioActual]);

  // 2. EFECTO EXCLUSIVO PARA EL AUTOFOCUS DE CUALQUIER MODAL
  useEffect(() => {
    // Usamos el operador || (OR) para verificar si AL MENOS UNO está abierto
    if (modalFormulario || modalTipo || modalZona || modalHab || modalHotel) {
      setTimeout(() => {
        primerInputRef.current?.focus();
      }, 100);
    }
  }, [modalFormulario, modalTipo, modalZona, modalHab, modalHotel]);

  // 3. EFECTO PARA PERSONALIZAR LA PESTAÑA DEL NAVEGADOR
  useEffect(() => {
    document.title = esSuperusuario
      ? "SWAOS | Comando SaaS"
      : "SWAOS | Panel Administrativo";

    // Si no tienes favicons distintos aún, puedes borrar las siguientes dos líneas
    const favicon = document.getElementById("favicon");
    if (favicon) favicon.href = "/vite.svg";
  }, [esSuperusuario]);

  // ==========================================
  // FUNCIONES PARA PERSONAL
  // ==========================================
  const abrirModalNuevoEmp = () => {
    setEdicionId(0);
    setNombre("");
    setPrimerApellido("");
    setSegundoApellido("");
    setEmail("");
    setPassword("");
    setRol("Camarista");
    setHotelIdEmp(usuarioActual?.hotel_id || 1);
    setEstatusEmp("Activo");
    setPermisosEmp([]);
    setHoraEntr("");
    setHoraSal("");
    setMinutosTolerancia(15);
    setFotoRostro(null);
    setFotoRostroPreview(null);
    setModalFormulario(true);
    setDiasDescanso([]);
    setFechaNacimiento("");
    setFechaIngreso("");
  };

  const abrirModalEditarEmp = (u) => {
    setEdicionId(u.id);
    setNombre(u.nombre);
    setPrimerApellido(u.primer_apellido);
    setSegundoApellido(u.segundo_apellido || "");
    setEmail(u.email);
    setPassword("");
    setRol(u.rol);
    setHotelIdEmp(u.hotel_base_id);
    setEstatusEmp(u.estatus || "Activo");
    setPermisosEmp(u.permisos || []);
    setHoraEntr(u.hora_entrada || "");
    setHoraSal(u.hora_salida || "");
    setMinutosTolerancia(u.minutos_tolerancia ?? 15);
    setExentoAsistencia(Number(u.exento_asistencia) || 0);
    setFechaNacimiento(u.fecha_nacimiento || "");
    setFechaIngreso(u.fecha_ingreso || "");
    setFotoRostro(null);
    setFotoRostroPreview(
      u.foto_perfil_url ? `${API_URL}/${u.foto_perfil_url}` : null,
    );
    setModalFormulario(true);
    // <-- Agrega este bloque para leer correctamente el JSON de la BD
    let diasParsed = [];
    try {
      diasParsed =
        typeof u.dias_descanso === "string"
          ? JSON.parse(u.dias_descanso)
          : u.dias_descanso || [];
    } catch (e) {}
    setDiasDescanso(diasParsed);
  };

  const handleGuardarUsuario = async (e) => {
    e.preventDefault();

    // --- VALIDACIONES ESTRICTAS DE RH ---
    if (!fechaNacimiento || !fechaIngreso) {
      alertaToast(
        "error",
        "🛑 La fecha de nacimiento y de ingreso son obligatorias.",
      );
      return;
    }
    if (fechaIngreso > hoyStr) {
      alertaToast("error", "🛑 La fecha de ingreso no puede ser en el futuro.");
      return;
    }
    if (fechaNacimiento > maxNacimientoStr) {
      alertaToast(
        "error",
        "🛑 Por ley, el empleado debe ser mayor de edad (18+ años).",
      );
      return;
    }
    // ------------------------------------

    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. Espera a tener red para guardar los cambios.",
      );
      return;
    }

    setGuardando(true);

    // USAMOS FORMDATA PARA PODER ENVIAR EL ARCHIVO DE IMAGEN DE IA
    let descriptorJson = null;
    if (fotoRostro) {
      descriptorJson = await extraerDescriptorDesdeArchivo(fotoRostro);
      if (!descriptorJson) {
        setGuardando(false);
        alertaToast(
          "error",
          "No se detectó un rostro claro en la foto. Usa una foto de frente y bien iluminada.",
        );
        return;
      }
    }

    const formData = new FormData();
    formData.append("id", edicionId);
    formData.append("nombre", nombre);
    formData.append("primer_apellido", primerApellido);
    formData.append("segundo_apellido", segundoApellido);
    formData.append("email", email);
    formData.append("password", password);
    formData.append("rol", rol);
    formData.append("hotel_base_id", hotelIdEmp);
    formData.append("estatus", estatusEmp);
    formData.append("hora_entrada", hora_entrada);
    formData.append("hora_salida", hora_salida);
    formData.append("minutos_tolerancia", minutosTolerancia);
    formData.append("exento_asistencia", exentoAsistencia);
    formData.append("rol_solicitante", usuarioActual?.rol || "Desconocido");
    formData.append("permisos", JSON.stringify(permisosEmp));
    formData.append("dias_descanso", JSON.stringify(diasDescanso));
    formData.append("fecha_nacimiento", fechaNacimiento);
    formData.append("fecha_ingreso", fechaIngreso);

    if (descriptorJson) {
      formData.append("descriptor_facial", descriptorJson);
    }

    if (fotoRostro) {
      formData.append("foto_rostro", fotoRostro);
    }

    fetch(`${API_URL}/guardar_usuario.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }, // NO enviamos Content-Type, fetch lo pone automático para FormData
      body: formData,
    })
      .then((res) => res.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalFormulario(false);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      })
      .catch(() => {
        setGuardando(false);
        alertaToast("error", "Error de red al conectar con el servidor");
      });
  };

  // ==========================================
  // MOTOR DE FILTRADO LOCAL (OMNI-SEARCH)
  // ==========================================
  const usuariosFiltradas = usuarios.filter((u) => {
    // 1. Jerarquía previa (silos departamentales)
    if (!esSuperusuario && !esAdmin) {
      if (
        usuarioActual?.rol === "Ama de Llaves" &&
        u.rol !== "Ama de Llaves" &&
        u.rol !== "Camarista"
      )
        return false;
      if (usuarioActual?.rol === "Recepcion" && u.rol !== "Recepcion")
        return false;
      if (usuarioActual?.rol === "Mantenimiento" && u.rol !== "Mantenimiento")
        return false;
      if (
        u.id !== usuarioActual?.id &&
        !["Ama de Llaves", "Recepcion", "Mantenimiento"].includes(
          usuarioActual?.rol,
        )
      )
        return false;
    }
    if (esAdmin && u.rol === "Superusuario") return false;

    const nombreCompleto =
      `${u.nombre} ${u.primer_apellido} ${u.segundo_apellido || ""}`.toLowerCase();
    const terminoBusqueda = busqueda.toLowerCase();

    // Coincidencia de Buscador (Nombre o Correo)
    const coincideBusqueda =
      nombreCompleto.includes(terminoBusqueda) ||
      (u.email || "").toLowerCase().includes(terminoBusqueda);

    // Coincidencia de Rol
    const coincideRol = filtroRol === "" || u.rol === filtroRol;

    // Coincidencia de Estatus
    const coincideEstatus =
      filtroEstatus === "" || (u.estatus || "Activo") === filtroEstatus;

    // Coincidencia de Hotel
    const coincideHotel =
      filtroHotel === "" || Number(u.hotel_base_id) === Number(filtroHotel);

    return coincideBusqueda && coincideRol && coincideEstatus && coincideHotel;
  });

  if (cargando) {
    return (
      <div className="text-center py-10 text-slate-400 font-bold animate-pulse">
        Cargando listado de usuarios...
      </div>
    );
  }

  // ==========================================
  // FUNCIONES PARA HOTELES (MODO SAAS CON ALIAS)
  // ==========================================
  const handleGuardarHotel = (e) => {
    e.preventDefault();

    // Candado de seguridad Offline
    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. Espera a tener red para guardar los cambios.",
      );
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/gestion_inventario.php?accion=guardar_hotel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: hotelEditId,
        nombre: nombreHotel,
        alias: aliasHotel,
        direccion: direccionHotel,
        estatus: estatusHotel,
        latitud: latitudHotel,
        longitud: longitudHotel,
        codigo_postal: cpHotel,
        regimen_fiscal: regimenHotel,
        correo_electronico: correoHotel,
        razon_social: razonSocialHotel,
        rfc: rfcHotel,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalHotel(false);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      });
  };

  // ==========================================
  // FUNCIONES PARA TIPOS DE HABITACIÓN
  // ==========================================
  const handleGuardarTipo = (e) => {
    e.preventDefault();

    // Candado de seguridad Offline
    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. Espera a tener red para guardar los cambios.",
      );
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/gestion_inventario.php?accion=guardar_tipo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: tipoEditId,
        hotel_id: hotelIdTipo,
        nombre: nombreTipo,
        estatus: estatusTipo,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalTipo(false);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      });
  };

  // ==========================================
  // FUNCIONES PARA ZONAS
  // ==========================================
  const handleGuardarZona = (e) => {
    e.preventDefault();

    // Candado de seguridad Offline
    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. Espera a tener red para guardar los cambios.",
      );
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/gestion_inventario.php?accion=guardar_zona`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: zonaEditId,
        hotel_id: hotelIdZona,
        nombre: nombreZona,
        estatus: estatusZona,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalZona(false);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      });
  };

  // ==========================================
  // FUNCIONES PARA HABITACIONES
  // ==========================================
  const abrirModalNuevaHab = () => {
    setHabEditId(0);
    setNumHab("");
    const tiposDisponibles = tipos.filter(
      (t) =>
        t.estatus !== "Inactivo" &&
        Number(t.hotel_id) === Number(usuarioActual?.hotel_id || 1),
    );
    setTipoHab(tiposDisponibles[0]?.nombre || "Estándar");
    setHotelIdHab(usuarioActual?.hotel_id || 1);
    setZonaIdHab(zonas[0]?.id || 0);
    setModalHab(true);
  };

  const abrirModalEditarHab = (h) => {
    setHabEditId(h.id);
    setNumHab(h.numero);
    setTipoHab(h.tipo || "Estándar");
    setHotelIdHab(h.hotel_id);
    setZonaIdHab(h.zona_actual_id || 0);
    setModalHab(true);
  };

  const handleGuardarHabitacion = (e) => {
    e.preventDefault();

    // Candado de seguridad Offline
    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. Espera a tener red para guardar los cambios.",
      );
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/gestion_inventario.php?accion=guardar_habitacion`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: habEditId,
        hotel_id: hotelIdHab,
        zona_id: zonaIdHab,
        numero: numHab,
        tipo: tipoHab,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalHab(false);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      });
  };

  // ==========================================
  // ELIMINADOR GENÉRICO CON MODAL SWEETALERT2
  // ==========================================
  const handleEliminarItem = async (id, tabla, nombreItem) => {
    const esOscuro = document.documentElement.classList.contains("dark");

    const confirmacion = await Swal.fire({
      title: "¿Eliminar permanentemente?",
      text: `Estás a punto de borrar "${nombreItem}" Una vez eliminado, no podrás recuperar su información.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Sí, eliminar ahora",
      cancelButtonText: "Cancelar",
      background: esOscuro ? "#1e293b" : "#ffffff",
      color: esOscuro ? "#f8fafc" : "#0f172a",
      customClass: {
        popup:
          "border border-slate-200 dark:border-slate-700 shadow-2xl rounded-3xl",
        confirmButton: "rounded-xl font-bold px-5 py-2.5 text-sm",
        cancelButton: "rounded-xl font-bold px-5 py-2.5 text-sm",
      },
    });

    if (!confirmacion.isConfirmed) return;

    // Candado de seguridad Offline (después de confirmar)
    if (!navigator.onLine) {
      alertaToast(
        "error",
        "⚡ Sin conexión. No se puede eliminar el registro en este momento.",
      );
      return;
    }

    const url =
      tabla === "usuarios"
        ? `${API_URL}/eliminar_usuario.php`
        : `${API_URL}/gestion_inventario.php?accion=eliminar_item`;
    const body = tabla === "usuarios" ? { id } : { id, tabla };

    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          alertaToast("success", res.message);
          cargarTodo();
        } else {
          alertaToast("error", res.message);
        }
      })
      .catch(() => alertaToast("error", "Fallo de conexión al eliminar"));
  };

  return (
    <div className="bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 min-h-screen font-sans p-4 md:p-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        {/* CABECERA Y SELECTOR DE PESTAÑAS */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-colors">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
              <span>⚙️</span> Administración de Plataforma{" "}
              {esSuperusuario && (
                <span className="text-xs bg-purple-200 text-white px-2 py-0.5 rounded-md uppercase tracking-wider">
                  Modo SaaS
                </span>
              )}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-semibold">
              Control total de personal, creación de hoteles, zonas operativas y
              cuartos
            </p>
          </div>

          <div className="bg-slate-100 dark:bg-slate-900 p-1 rounded-xl flex flex-wrap gap-1 w-full md:w-auto transition-colors">
            {tieneAcceso("crear_empleado") && (
              <button
                onClick={() => {
                  setPestaña("personal");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "personal" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>👥</span> Personal y Roles
              </button>
            )}

            {tieneAcceso("ver_asistencias") && (
              <button
                onClick={() => {
                  setPestaña("asistencias");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "asistencias" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>⌚</span> Asistencias
              </button>
            )}

            {tieneAcceso("crear_empleado") && (
              <button
                onClick={() => {
                  setPestaña("comunicados");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "comunicados" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>📢</span> Comunicados RH
              </button>
            )}

            {esSuperusuario && (
              <button
                onClick={() => {
                  setPestaña("hoteles");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "hoteles" ? "bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🏢</span> Hoteles (SaaS)
              </button>
            )}

            {tieneAcceso("gestionar_zonas") && (
              <button
                onClick={() => {
                  setPestaña("tipos");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "tipos" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🛏️</span> Tipos de Hab.
              </button>
            )}

            {tieneAcceso("gestionar_zonas") && (
              <button
                onClick={() => {
                  setPestaña("zonas");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "zonas" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🗺️</span> Zonas
              </button>
            )}

            {tieneAcceso("gestionar_habitaciones") && (
              <button
                onClick={() => {
                  setPestaña("habitaciones");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "habitaciones" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🚪</span> Habitaciones
              </button>
            )}

            {tieneAcceso("gestionar_habitaciones") && (
              <button
                onClick={() => {
                  setPestaña("inventario_blancos");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "inventario_blancos" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🧺</span> Almacén de Blancos
              </button>
            )}

            {tieneAcceso("gestionar_habitaciones") && (
              <button
                onClick={() => {
                  setPestaña("qr");
                  setPaginaActual(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${pestaña === "qr" ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"}`}
              >
                <span>🖨️</span> Códigos QR
              </button>
            )}
          </div>
        </div>

        {cargando && (
          <div className="text-center py-20 text-slate-400 font-bold animate-pulse">
            Sincronizando inventarios de base de datos...
          </div>
        )}
        
        {/* ========================================================= */}
        {/* PESTAÑA: ALMACÉN Y CONTROL DE BLANCOS */}
        {/* ========================================================= */}
        {!cargando &&
          pestaña === "inventario_blancos" &&
          tieneAcceso("gestionar_habitaciones") && (
            <div className="animate-fadeIn">
              <PanelInventarioBlancos token={token} />
            </div>
          )}

        {/* ========================================================= */}
        {/* PESTAÑA 1: PERSONAL Y ROLES */}
        {/* ========================================================= */}
        {!cargando &&
          pestaña === "personal" &&
          tieneAcceso("crear_empleado") && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
              <div className="p-6 border-b border-slate-100 dark:border-slate-700/80 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
                <div>
                  <h2 className="font-bold text-slate-800 dark:text-white text-lg">
                    Directorio de Empleados
                  </h2>
                  <p className="text-xs text-slate-400">
                    Total registrados: {usuarios.length} cuentas
                  </p>
                </div>
                <button
                  onClick={abrirModalNuevoEmp}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
                >
                  <span>➕</span> Nuevo Empleado
                </button>
              </div>
              {/* ========================================== */}
              {/* BARRA DE FILTROS ESTILO INCIDENCIAS */}
              {/* ========================================== */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                {/* 1. Selector de Hotel (Visible para Superusuario y Administrador) */}
                {["Superusuario", "Administrador"].includes(
                  usuarioActual?.rol,
                ) && (
                  <select
                    value={filtroHotel}
                    onChange={(e) => setFiltroHotel(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold focus:ring-2 focus:ring-indigo-400"
                  >
                    <option value="">🏢 Todos (Hoteles)</option>
                    {hoteles.map((h) => (
                      <option key={h.id} value={h.id}>
                        🏨 {h.alias || h.nombre}
                      </option>
                    ))}
                  </select>
                )}

                {/* 2. Buscador Inteligente Omni-Search */}
                <div className="flex-1 min-w-[200px] relative">
                  <span className="absolute left-3 top-3 text-slate-400">
                    🔍
                  </span>
                  <input
                    type="search"
                    placeholder="Buscar empleado..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold focus:ring-2 focus:ring-indigo-400"
                  />
                </div>

                {/* 3. Selector de Roles (Corregido con filtroRol) */}
                <select
                  value={filtroRol}
                  onChange={(e) => setFiltroRol(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="">⏳ Todos (Roles)</option>
                  <option value="Administrador">Administrador</option>
                  <option value="Camarista">Camarista</option>
                  <option value="Ama de Llaves">Ama de Llaves</option>
                  <option value="Recepcion">Recepcion</option>
                  <option value="Mantenimiento">Mantenimiento</option>
                  <option value="Almacenista">Almacenista</option>
                </select>

                {/* 4. Selector de Estatus (Corregido con filtroEstatus) */}
                <select
                  value={filtroEstatus}
                  onChange={(e) => setFiltroEstatus(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="">⏳ Todos (Estatus)</option>
                  <option value="Activo">✅ Activo</option>
                  <option value="Inactivo">❌ Inactivo</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                      <th className="p-4">ID</th>
                      <th className="p-4">Nombre Completo</th>
                      <th className="p-4">Correo</th>
                      <th className="p-4">Rol / Depto</th>
                      <th className="p-4">Estatus</th>
                      <th className="p-4">Hotel</th>
                      <th className="p-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {usuariosFiltradas.length === 0 ? (
                      <tr>
                        <td
                          colSpan="7"
                          className="text-center py-12 text-slate-400 dark:text-slate-500"
                        >
                          <div className="flex flex-col items-center justify-center gap-2">
                            <span className="text-3xl">🔍</span>
                            <p className="font-bold text-base">
                              No se encontraron empleados con los filtros
                              actualizados
                            </p>
                            <p className="text-xs text-slate-400">
                              Intenta buscando con otro nombre o limpiando los
                              selectores.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      getItemsPaginados(usuariosFiltradas).map((u) => {
                        const colorBadge =
                          ROLES_COLORES[u.rol] ||
                          "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200";
                        const nombreComp =
                          `${u.nombre} ${u.primer_apellido} ${u.segundo_apellido || ""}`.trim();
                        const esTu = u.id === usuarioActual?.id;
                        const esActivo = u.estatus !== "Inactivo";
                        return (
                          <tr
                            key={u.id}
                            className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${!esActivo ? "opacity-50 grayscale-[50%]" : ""}`}
                          >
                            <td className="p-4 font-mono text-xs text-slate-400">
                              #{u.id}
                            </td>
                            <td className="p-4 font-bold text-slate-800 dark:text-white flex items-center gap-2">
                              <span>{nombreComp}</span>{" "}
                              {esTu && (
                                <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded">
                                  Tú
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-slate-600 dark:text-slate-300 font-normal">
                              {u.email}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold border ${colorBadge}`}
                              >
                                {u.rol}
                              </span>
                            </td>
                            {/* COLUMNA ESTATUS */}
                            <td className="p-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase border whitespace-nowrap ${esActivo ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"}`}
                              >
                                ● {u.estatus || "Activo"}
                              </span>
                            </td>
                            {/* COLUMNA HOTEL */}
                            <td className="p-4">
                              <span className="inline-flex items-center whitespace-nowrap bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800/40 text-xs">
                                {getHotelLabel(u.hotel_base_id)}
                              </span>
                            </td>
                            {/* COLUMNA ACCIONES */}
                            <td className="p-4">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => abrirModalEditarEmp(u)}
                                  className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                                >
                                  ✏️ Editar
                                </button>
                                {!esTu && u.id !== 1 && (
                                  <button
                                    onClick={() =>
                                      handleEliminarItem(
                                        u.id,
                                        "usuarios",
                                        nombreComp,
                                      )
                                    }
                                    className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    🗑️ Borrar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                <RenderPaginacion lista={usuariosFiltrados} />
              </div>
            </div>
          )}

        {/* ========================================================= */}
        {/* PESTAÑA COMUNICADOS RH */}
        {/* ========================================================= */}
        {!cargando && pestaña === "comunicados" && (
          <PanelAnuncios
            usuarios={usuarios}
            hoteles={hoteles}
            usuarioActual={usuarioActual}
            token={token}
          />
        )}

        {/* ========================================================= */}
        {/* PESTAÑA ASISTENCIAS */}
        {/* ========================================================= */}
        {!cargando &&
          pestaña === "asistencias" &&
          tieneAcceso("ver_asistencias") && (
            <div className="animate-fadeIn">
              {/* Agregamos hoteles={hoteles} */}
              <TablaAsistencias
                usuarioActual={usuarioActual}
                token={token}
                hoteles={hoteles}
                usuarios={usuarios}
              />
            </div>
          )}

        {/* ========================================================= */}
        {/* PESTAÑA 2: HOTELES (MODO SAAS CON ALIAS) */}
        {/* ========================================================= */}
        {!cargando && pestaña === "hoteles" && esSuperusuario && (
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700/80 flex justify-between items-center bg-purple-50/50 dark:bg-purple-900/20">
              <div>
                <h2 className="font-bold text-slate-800 dark:text-white text-lg">
                  Catálogo de Hoteles y Tenants
                </h2>
                <p className="text-xs text-slate-400">
                  Total conectados: {hoteles.length} propiedades
                </p>
              </div>
              <button
                onClick={() => {
                  setHotelEditId(0);
                  setNombreHotel("");
                  setAliasHotel("");
                  setDireccionHotel("");
                  setEstatusHotel("Activo");
                  setLatitudHotel("");
                  setLongitudHotel("");
                  setCpHotel("");
                  setRegimenHotel("");
                  setCorreoHotel("");
                  setRazonSocialHotel("");
                  setRfcHotel("");
                  setModalHotel(true);
                }}
                className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
              >
                <span>🏢</span> Registrar Nuevo Hotel
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                    <th className="p-4">ID</th>
                    <th className="p-4">Nombre de la Propiedad</th>
                    <th className="p-4">Alias / Siglas</th>
                    <th className="p-4">Ubicación / Dirección</th>
                    <th className="p-4">Estatus</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {getItemsPaginados(hoteles).map((h) => {
                    const esActivo = h.estatus !== "Inactivo";
                    return (
                      <tr
                        key={h.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${!esActivo ? "opacity-50 grayscale-[50%]" : ""}`}
                      >
                        <td className="p-4 font-mono text-xs text-purple-600 dark:text-purple-400 font-bold">
                          #TENANT-{h.id}
                        </td>
                        <td className="p-4 font-black text-slate-800 dark:text-white text-base flex items-center gap-2">
                          <span>🏨</span> {h.nombre}
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-black px-2.5 py-1 rounded-md text-xs border border-purple-300 dark:border-purple-800">
                            {h.alias || "N/A"}
                          </span>
                        </td>
                        <td className="p-4 text-slate-500 dark:text-slate-400 font-normal">
                          {h.direccion || "Sin dirección"}
                        </td>

                        <td className="p-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase border whitespace-nowrap ${esActivo ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30"}`}
                          >
                            ● {h.estatus || "Activo"}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              setHotelEditId(h.id);
                              setNombreHotel(h.nombre);
                              setAliasHotel(h.alias || "");
                              setDireccionHotel(h.direccion);
                              setEstatusHotel(h.estatus || "Activo");
                              setLatitudHotel(h.latitud || "");
                              setLongitudHotel(h.longitud || "");
                              setCpHotel(h.codigo_postal || "");
                              setRegimenHotel(h.regimen_fiscal || "");
                              setCorreoHotel(h.correo_electronico || "");
                              setRazonSocialHotel(h.razon_social || "");
                              setRfcHotel(h.rfc || "");
                              setModalHotel(true);
                            }}
                            className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap"
                          >
                            ✏️ Editar
                          </button>
                          {h.id > 2 && (
                            <button
                              onClick={() =>
                                handleEliminarItem(h.id, "hoteles", h.nombre)
                              }
                              className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 px-3 py-1.5 rounded-lg text-xs font-bold"
                            >
                              🗑️ Borrar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <RenderPaginacion lista={hoteles} />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PESTAÑA 3: TIPOS DE HABITACIÓN */}
        {/* ========================================================= */}
        {!cargando && pestaña === "tipos" && tieneAcceso("gestionar_zonas") && (
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700/80 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
              <div>
                <h2 className="font-bold text-slate-800 dark:text-white text-lg">
                  Catálogo de Tipos y Categorías de Habitación
                </h2>
                <p className="text-xs text-slate-400">
                  Las categorías disponibles al dar de alta nuevos cuartos
                </p>
              </div>
              <button
                onClick={() => {
                  setTipoEditId(0);
                  setNombreTipo("");
                  setHotelIdTipo(usuarioActual?.hotel_id || 1);
                  setEstatusTipo("Activo");
                  setModalTipo(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
              >
                <span>➕</span> Crear categoría
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                    <th className="p-4">ID</th>
                    <th className="p-4">Hotel Perteneciente</th>
                    <th className="p-4">Nombre de la Categoría</th>
                    <th className="p-4">Estatus</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {getItemsPaginados(tipos).map((t) => {
                    const esActivo = t.estatus !== "Inactivo";
                    return (
                      <tr
                        key={t.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${!esActivo ? "opacity-50 grayscale-[50%]" : ""}`}
                      >
                        <td className="p-4 font-mono text-xs text-slate-400">
                          #{t.id}
                        </td>
                        <td className="p-4">
                          <span className="bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800/40 text-xs">
                            {getHotelLabel(t.hotel_id)}
                          </span>
                        </td>
                        <td className="p-4 font-black text-slate-800 dark:text-white text-base">
                          🛏️ {t.nombre}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase border ${esActivo ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"}`}
                          >
                            ● {t.estatus || "Activo"}
                          </span>
                        </td>

                        <td className="p-4 text-right space-x-2">
                          {/* 🧺 NUEVO BOTÓN DE RECETA DE BLANCOS */}
                          <button
                            onClick={() => abrirModalRecetaBlancos(t)}
                            className="bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap"
                            title="Configurar blancos estándar para Salidas Confirmadas"
                          >
                            🧺 Blancos
                          </button>
                          <button
                            onClick={() => {
                              setTipoEditId(t.id);
                              setNombreTipo(t.nombre);
                              setHotelIdTipo(t.hotel_id);
                              setEstatusTipo(t.estatus || "Activo");
                              setModalTipo(true);
                            }}
                            className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            ✏️ Editar
                          </button>
                          <button
                            onClick={() =>
                              handleEliminarItem(
                                t.id,
                                "tipos_habitacion",
                                t.nombre,
                              )
                            }
                            className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            🗑️ Borrar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <RenderPaginacion lista={tipos} />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PESTAÑA 4: ZONAS OPERATIVAS */}
        {/* ========================================================= */}
        {!cargando && pestaña === "zonas" && tieneAcceso("gestionar_zonas") && (
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700/80 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
              <div>
                <h2 className="font-bold text-slate-800 dark:text-white text-lg">
                  Zonas de Asignación en Tablero
                </h2>
                <p className="text-xs text-slate-400">
                  Las columnas donde el Ama de Llaves distribuye el aseo
                </p>
              </div>
              <button
                onClick={() => {
                  setZonaEditId(0);
                  setNombreZona("");
                  setHotelIdZona(usuarioActual?.hotel_id || 1);
                  setEstatusZona("Activo");
                  setModalZona(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
              >
                <span>➕</span> Crear Nueva Zona
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                    <th className="p-4">ID</th>
                    <th className="p-4">Hotel Perteneciente</th>
                    <th className="p-4">Nombre de Zona (Columna)</th>
                    <th className="p-4">Estatus</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {getItemsPaginados(zonas).map((z) => {
                    const esActivo = z.estatus !== "Inactivo";
                    return (
                      <tr
                        key={z.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${!esActivo ? "opacity-50 grayscale-[50%]" : ""}`}
                      >
                        <td className="p-4 font-mono text-xs text-slate-400">
                          #{z.id}
                        </td>
                        <td className="p-4">
                          <span className="bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800/40 text-xs">
                            {getHotelLabel(z.hotel_id)}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-slate-800 dark:text-white text-base">
                          🗺️ {z.nombre}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase border ${esActivo ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"}`}
                          >
                            ● {z.estatus || "Activo"}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              setZonaEditId(z.id);
                              setNombreZona(z.nombre);
                              setHotelIdZona(z.hotel_id);
                              setEstatusZona(z.estatus || "Activo");
                              setModalZona(true);
                            }}
                            className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            ✏️ Editar
                          </button>
                          <button
                            onClick={() =>
                              handleEliminarItem(z.id, "zonas", z.nombre)
                            }
                            className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            🗑️ Borrar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <RenderPaginacion lista={zonas} />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PESTAÑA 5: HABITACIONES */}
        {/* ========================================================= */}
        {!cargando &&
          pestaña === "habitaciones" &&
          tieneAcceso("gestionar_habitaciones") && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
              <div className="p-6 border-b border-slate-100 dark:border-slate-700/80 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
                <div>
                  <h2 className="font-bold text-slate-800 dark:text-white text-lg">
                    Catálogo de Habitaciones
                  </h2>
                  <p className="text-xs text-slate-400">
                    Inventario físico: {habitaciones.length} cuartos
                    configurados
                  </p>
                </div>
                <button
                  onClick={abrirModalNuevaHab}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
                >
                  <span>➕</span> Registrar Habitación
                </button>
              </div>
              <div className="overflow-x-auto max-h-[600px]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 z-10">
                    <tr className="text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                      <th className="p-4">ID</th>
                      <th className="p-4">Hotel</th>
                      <th className="p-4">Número</th>
                      <th className="p-4">Tipo</th>
                      <th className="p-4">Zona Asignada</th>
                      <th className="p-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {getItemsPaginados(habitaciones).map((h) => (
                      <tr
                        key={h.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                      >
                        <td className="p-4 font-mono text-xs text-slate-400">
                          #{h.id}
                        </td>
                        <td className="p-4">
                          <span className="bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800/40 text-xs">
                            {getHotelLabel(h.hotel_id)}
                          </span>
                        </td>
                        <td className="p-4 font-black text-slate-800 dark:text-white text-lg">
                          🚪 Hab. {h.numero}
                        </td>
                        <td className="p-4">
                          <span className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-md text-xs font-bold border border-indigo-200 dark:border-indigo-800/40">
                            {h.tipo}
                          </span>
                        </td>
                        <td className="p-4 font-semibold text-slate-600 dark:text-slate-300">
                          {h.zona_nombre || (
                            <span className="text-amber-500 italic">
                              Sin Zona
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => abrirModalEditarHab(h)}
                            className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            ✏️ Editar
                          </button>
                          <button
                            onClick={() =>
                              handleEliminarItem(
                                h.id,
                                "habitaciones",
                                `Hab. ${h.numero}`,
                              )
                            }
                            className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/40 px-3 py-1.5 rounded-lg text-xs font-bold"
                          >
                            🗑️ Borrar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <RenderPaginacion lista={habitaciones} />
              </div>
            </div>
          )}
      </div>

      {/* ========================================================= */}
      {/* PESTAÑA 6: GENERADOR DE ETIQUETAS QR */}
      {/* ========================================================= */}
      {!cargando &&
        pestaña === "qr" &&
        tieneAcceso("gestionar_habitaciones") && (
          <div className="animate-fadeIn">
            <GeneradorQR />
          </div>
        )}

      {/* ========================================================= */}
      {/* MODAL 1: FORMULARIO EMPLEADO */}
      {/* ========================================================= */}
      {modalFormulario && (
        <div
          onClick={() => setModalFormulario(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl p-5 w-full max-w-5xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-y-auto max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>👤</span>{" "}
              {edicionId > 0
                ? `Editar Empleado #${edicionId}`
                : "Registrar Nuevo Empleado"}
            </h3>
            <form onSubmit={handleGuardarUsuario} className="space-y-3">
              {/* ====================================================== */}
              {/* BLOQUE 1: IDENTIDAD Y CUENTA (GRID PERFECTO 4 COLUMNAS) */}
              {/* ====================================================== */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-3 gap-y-3">
                {/* LÍNEA 1 */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Nombre(s)
                  </label>
                  <input
                    type="text"
                    required
                    ref={primerInputRef}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. María"
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    1er Apellido
                  </label>
                  <input
                    type="text"
                    required
                    value={primerApellido}
                    onChange={(e) => setPrimerApellido(e.target.value)}
                    placeholder="Ej. Hernández"
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    2do Apellido
                  </label>
                  <input
                    type="text"
                    value={segundoApellido}
                    onChange={(e) => setSegundoApellido(e.target.value)}
                    placeholder="Ej. Díaz"
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    🎂 F. Nacimiento
                  </label>
                  <input
                    type="date"
                    required
                    max={maxNacimientoStr}
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-pink-400 outline-none cursor-pointer"
                  />
                </div>

                {/* LÍNEA 2 */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="empleado@hotel.com"
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
                    autoComplete="nope"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    {edicionId > 0 ? "Nueva Contraseña" : "Contraseña"}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      edicionId > 0 ? "Vacía = sin cambios" : "••••••••"
                    }
                    required={edicionId === 0}
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none"
                    autoComplete="new-password"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Rol Operativo
                  </label>
                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value)}
                    disabled={edicionId === usuarioActual?.id}
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer disabled:opacity-50"
                  >
                    {(esSuperusuario ||
                      esAdmin ||
                      usuarioActual?.rol === "Ama de Llaves") && (
                      <option value="Camarista">🧹 Camarista</option>
                    )}
                    {(esSuperusuario ||
                      esAdmin ||
                      usuarioActual?.rol === "Recepcion") && (
                      <option value="Recepcion">🖥️ Recepcion</option>
                    )}
                    {(esSuperusuario ||
                      esAdmin ||
                      usuarioActual?.rol === "Mantenimiento") && (
                      <option value="Mantenimiento">🛠️ Mantenimiento</option>
                    )}
                    {(esSuperusuario || esAdmin) && (
                      <option value="Almacenista">📦 Almacenista</option>
                    )}
                    {(esSuperusuario ||
                      esAdmin ||
                      usuarioActual?.rol === "Ama de Llaves") && (
                      <option value="Ama de Llaves">🔑 Ama de Llaves</option>
                    )}
                    {(esAdmin || esSuperusuario) && (
                      <option value="Administrador">👔 Administrador</option>
                    )}
                    {esSuperusuario && (
                      <option value="Superusuario">🚀 Superusuario</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Estatus Cuenta
                  </label>
                  <select
                    value={estatusEmp}
                    onChange={(e) => setEstatusEmp(e.target.value)}
                    disabled={edicionId === usuarioActual?.id}
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer disabled:opacity-50"
                  >
                    <option value="Activo">● Activo</option>
                    <option value="Inactivo">🚫 Inactivo</option>
                  </select>
                </div>

                {/* ====================================================== */}
                {/* SEPARADOR VISUAL */}
                {/* ====================================================== */}
                <div className="col-span-1 sm:col-span-4 border-t border-slate-100 dark:border-slate-700 pt-2 mt-1">
                  <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">
                    Datos Operativos y Biometría
                  </span>
                </div>

                {/* LÍNEA 3 */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Hotel Asignado
                  </label>
                  <select
                    value={hotelIdEmp}
                    onChange={(e) => setHotelIdEmp(Number(e.target.value))}
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer"
                  >
                    {hoteles.map((h) => (
                      <option key={h.id} value={h.id}>
                        🏨 {h.alias || h.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    💼 F. Ingreso (Aniv.)
                  </label>
                  <input
                    type="date"
                    required
                    max={hoyStr}
                    value={fechaIngreso}
                    onChange={(e) => setFechaIngreso(e.target.value)}
                    className="w-full h-[34px] bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-semibold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Entrada Oficial
                  </label>
                  <input
                    type="time"
                    value={hora_entrada}
                    onChange={(e) => setHoraEntr(e.target.value)}
                    required
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Salida Oficial
                  </label>
                  <input
                    type="time"
                    value={hora_salida}
                    onChange={(e) => setHoraSal(e.target.value)}
                    required
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer"
                  />
                </div>

                {/* LÍNEA 4 */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Tolerancia (Min)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minutosTolerancia}
                    onChange={(e) => setMinutosTolerancia(e.target.value)}
                    className="w-full h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg px-2 text-xs font-bold focus:ring-2 focus:ring-indigo-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5">
                    Excepción de Faltas
                  </label>
                  <label
                    className="flex items-center justify-center gap-2 h-[34px] cursor-pointer bg-emerald-50 dark:bg-emerald-900/20 px-2 rounded-lg border border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100 transition-colors"
                    title="Al marcar esta casilla, el sistema NO le generará Faltas Automáticas."
                  >
                    <input
                      type="checkbox"
                      checked={exentoAsistencia === 1}
                      onChange={(e) =>
                        setExentoAsistencia(e.target.checked ? 1 : 0)
                      }
                      className="w-3.5 h-3.5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-[11px] font-black text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                      Exentar Reloj
                    </span>
                  </label>
                </div>
                {/* LA FOTO OCUPA 2 COLUMNAS PARA DARLE AIRE */}
                <div className="col-span-1 sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-0.5 flex justify-between">
                    <span>Foto IA Maestro</span>{" "}
                    {fotoRostroPreview && (
                      <span className="text-emerald-500">✅ Lista</span>
                    )}
                  </label>
                  <input
                    type="file"
                    id="foto-rostro"
                    accept="image/jpeg, image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) {
                        setFotoRostro(file);
                        setFotoRostroPreview(URL.createObjectURL(file));
                      }
                    }}
                  />
                  <div className="flex gap-2 h-[34px]">
                    {fotoRostroPreview && (
                      <img
                        src={fotoRostroPreview}
                        alt="Preview"
                        className="w-[34px] h-[34px] rounded-lg object-cover border border-slate-300"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById("foto-rostro").click()
                      }
                      className="flex-1 border border-dashed border-slate-300 bg-slate-50 font-semibold rounded-lg text-[11px] hover:bg-slate-100 transition-colors flex justify-center items-center h-full"
                    >
                      📷 {fotoRostro ? "Cambiar Foto" : "Subir Foto"}
                    </button>
                  </div>
                </div>

                {/* LÍNEA 5: DESCANSOS CENTRADOS */}
                <div className="col-span-1 sm:col-span-4 mt-1">
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1 text-center">
                    Días de Descanso Fijos
                  </label>
                  <div className="flex justify-center gap-1.5 max-w-md mx-auto">
                    {[
                      { full: "Lunes", corto: "L" },
                      { full: "Martes", corto: "M" },
                      { full: "Miércoles", corto: "M" },
                      { full: "Jueves", corto: "J" },
                      { full: "Viernes", corto: "V" },
                      { full: "Sábado", corto: "S" },
                      { full: "Domingo", corto: "D" },
                    ].map((dia) => (
                      <button
                        type="button"
                        key={dia.full}
                        onClick={() => toggleDiaDescanso(dia.full)}
                        title={dia.full}
                        className={`flex-1 aspect-square max-h-[34px] max-w-[34px] flex items-center justify-center rounded-lg text-xs font-bold border transition-colors ${diasDescanso.includes(dia.full) ? "bg-indigo-100 border-indigo-300 text-indigo-700 shadow-sm dark:bg-indigo-900/40 dark:border-indigo-600 dark:text-indigo-300" : "bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"}`}
                      >
                        {dia.corto}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* ====================================================== */}
              {/* LÍNEA 6: PERMISOS ACORTADOS */}
              {/* ====================================================== */}
              {(esSuperusuario || usuarioActual?.rol === "Administrador") && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700 mt-2">
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-2 text-center">
                    Permisos del Sistema (Opcional)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                    {[
                      { id: "crear_empleado", label: "👥 Adm. Personal" },
                      { id: "ver_asistencias", label: "⌚ Ver Asistencias" },
                      {
                        id: "editar_asistencias",
                        label: "✏️ Edit. Asistencias",
                      },
                      { id: "gestionar_hoteles", label: "🏢 Adm. Hoteles" },
                      { id: "gestionar_zonas", label: "🗺️ Zonas y Tipos" },
                      {
                        id: "gestionar_habitaciones",
                        label: "🚪 Cuartos y QR",
                      },
                      { id: "asignar_camaristas", label: "🔑 Asignar Zonas" },
                      { id: "ver_inventario", label: "📦 Ver Almacén" },
                      {
                        id: "gestionar_inventario",
                        label: "➕ Entradas/Salidas",
                      },
                    ]
                      .filter((p) => {
                        if (esSuperusuario) return true;
                        if (usuarioActual?.rol === "Administrador")
                          return p.id !== "gestionar_hoteles";
                        return false;
                      })
                      .map((permiso) => (
                        <label
                          key={permiso.id}
                          className={`flex items-center gap-1.5 p-1.5 rounded-lg border cursor-pointer transition-colors ${permisosEmp.includes(permiso.id) ? "bg-indigo-50 border-indigo-200 dark:bg-indigo-900/30" : "bg-slate-50 border-slate-200 dark:bg-slate-900"} ${edicionId === usuarioActual?.id ? "opacity-60 cursor-not-allowed" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={permisosEmp.includes(permiso.id)}
                            onChange={() =>
                              edicionId !== usuarioActual?.id &&
                              togglePermiso(permiso.id)
                            }
                            disabled={edicionId === usuarioActual?.id}
                            className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer"
                          />
                          <span
                            className={`text-[10px] font-bold whitespace-nowrap truncate ${permisosEmp.includes(permiso.id) ? "text-indigo-800" : "text-slate-600"}`}
                            title={permiso.label}
                          >
                            {permiso.label}
                          </span>
                        </label>
                      ))}
                  </div>
                </div>
              )}

              {/* ====================================================== */}
              {/* BOTONES FINALES */}
              {/* ====================================================== */}
              <div className="flex gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setModalFormulario(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2.5 rounded-xl text-xs transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl shadow-md disabled:opacity-50 text-xs transition-colors"
                >
                  {guardando
                    ? "Guardando..."
                    : edicionId > 0
                      ? "Actualizar Empleado"
                      : "Crear Empleado"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: FORMULARIO HOTEL CON ALIAS */}
      {/* ========================================================= */}
      {modalHotel && (
        <div
          onClick={() => setModalHotel(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>🏢</span>{" "}
              {hotelEditId > 0
                ? `Editar Hotel #${hotelEditId}`
                : "Aprovisionar Nuevo Hotel"}
            </h3>
            <form onSubmit={handleGuardarHotel} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    ref={primerInputRef}
                    value={nombreHotel}
                    onChange={(e) => setNombreHotel(e.target.value)}
                    placeholder="Ej. Hotel Playa Victoria"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Alias / Siglas Cortas
                  </label>
                  <input
                    type="text"
                    required
                    value={aliasHotel}
                    onChange={(e) => setAliasHotel(e.target.value)}
                    placeholder="Ej. Hotel PV"
                    className="w-full bg-purple-50 dark:bg-purple-950/60 border border-purple-300 dark:border-purple-700 text-purple-900 dark:text-purple-200 rounded-lg p-2.5 text-sm font-black focus:ring-2 focus:ring-purple-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Dirección Física
                </label>
                <input
                  type="text"
                  value={direccionHotel}
                  onChange={(e) => setDireccionHotel(e.target.value)}
                  placeholder="Ej. Av. Marítima 400, Mazatlán"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Latitud (GPS)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={latitudHotel}
                    onChange={(e) => setLatitudHotel(e.target.value)}
                    placeholder="Ej. 23.2314"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Longitud (GPS)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={longitudHotel}
                    onChange={(e) => setLongitudHotel(e.target.value)}
                    placeholder="Ej. -106.4152"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* SEPARADOR VISUAL */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-3 block">
                  🧾 Datos Fiscales (Facturación CFDI 4.0)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Razón Social (Sin SA de CV)
                    </label>
                    <input
                      type="text"
                      value={razonSocialHotel}
                      onChange={(e) =>
                        setRazonSocialHotel(e.target.value.toUpperCase())
                      }
                      placeholder="Ej. OPERADORA TURISTICA"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      RFC
                    </label>
                    <input
                      type="text"
                      maxLength="13"
                      value={rfcHotel}
                      onChange={(e) =>
                        setRfcHotel(e.target.value.toUpperCase())
                      }
                      placeholder="Ej. OTM120304XYZ"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Régimen Fiscal
                  </label>
                  <select
                    value={regimenHotel}
                    onChange={(e) => setRegimenHotel(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none cursor-pointer"
                  >
                    <option value="">Seleccionar Régimen...</option>
                    <option value="601">
                      601 - General de Ley Personas Morales
                    </option>
                    <option value="612">
                      612 - Personas Físicas con Actividades Empresariales
                    </option>
                    <option value="626">
                      626 - Régimen Simplificado de Confianza
                    </option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <div className="w-1/3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      C.P.
                    </label>
                    <input
                      type="text"
                      maxLength="5"
                      value={cpHotel}
                      onChange={(e) => setCpHotel(e.target.value)}
                      placeholder="82000"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                    />
                  </div>
                  <div className="w-2/3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Estatus
                    </label>
                    <select
                      value={estatusHotel}
                      onChange={(e) => setEstatusHotel(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-purple-400 focus:outline-none cursor-pointer"
                    >
                      <option value="Activo">● Activo</option>
                      <option value="Inactivo">🚫 Inactivo</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Correo de Contacto / Facturación
                </label>
                <input
                  type="email"
                  value={correoHotel}
                  onChange={(e) => setCorreoHotel(e.target.value)}
                  placeholder="admin@hotel.com"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-purple-400 focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
                <button
                  type="button"
                  onClick={() => setModalHotel(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl shadow-md disabled:opacity-50 text-sm"
                >
                  {guardando ? "Aprovisionando..." : "Guardar Hotel"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: FORMULARIO TIPOS DE HABITACIÓN */}
      {/* ========================================================= */}
      {modalTipo && (
        <div
          onClick={() => setModalTipo(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>🛏️</span>{" "}
              {tipoEditId > 0
                ? `Editar Categoría #${tipoEditId}`
                : "Crear Categoría"}
            </h3>
            <form onSubmit={handleGuardarTipo} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Nombre del Tipo / Categoría
                </label>
                <input
                  type="text"
                  required
                  ref={primerInputRef}
                  value={nombreTipo}
                  onChange={(e) => setNombreTipo(e.target.value)}
                  placeholder="Ej. Villa Frente al Mar, Penthouse..."
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Hotel Perteneciente
                  </label>
                  <select
                    value={hotelIdTipo}
                    onChange={(e) => setHotelIdTipo(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                  >
                    {hoteles.map((h) => (
                      <option key={h.id} value={h.id}>
                        🏨 {h.alias || h.nombre} (ID {h.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Estatus
                  </label>
                  <select
                    value={estatusTipo}
                    onChange={(e) => setEstatusTipo(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                  >
                    <option value="Activo">● Activo</option>
                    <option value="Inactivo">🚫 Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
                <button
                  type="button"
                  onClick={() => setModalTipo(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md disabled:opacity-50 text-sm"
                >
                  {guardando ? "Guardando..." : "Guardar Categoría"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: FORMULARIO ZONAS */}
      {/* ========================================================= */}
      {modalZona && (
        <div
          onClick={() => setModalZona(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>🗺️</span>{" "}
              {zonaEditId > 0
                ? `Editar Zona #${zonaEditId}`
                : "Crear Zona Operativa"}
            </h3>
            <form onSubmit={handleGuardarZona} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Nombre de la Zona (Columna en Tablero)
                </label>
                <input
                  type="text"
                  required
                  ref={primerInputRef}
                  value={nombreZona}
                  onChange={(e) => setNombreZona(e.target.value)}
                  placeholder="Ej. Zona 6 (Piso 14)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Hotel Perteneciente
                  </label>
                  <select
                    value={hotelIdZona}
                    onChange={(e) => setHotelIdZona(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                  >
                    {hoteles.map((h) => (
                      <option key={h.id} value={h.id}>
                        🏨 {h.alias || h.nombre} (ID {h.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Estatus Zona
                  </label>
                  <select
                    value={estatusZona}
                    onChange={(e) => setEstatusZona(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                  >
                    <option value="Activo">● Activo</option>
                    <option value="Inactivo">🚫 Inactiva</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
                <button
                  type="button"
                  onClick={() => setModalZona(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md disabled:opacity-50 text-sm"
                >
                  {guardando ? "Guardando..." : "Guardar Zona"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 5: FORMULARIO HABITACIÓN */}
      {/* ========================================================= */}
      {modalHab && (
        <div
          onClick={() => setModalHab(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>🚪</span>{" "}
              {habEditId > 0
                ? `Editar Habitación #${habEditId}`
                : "Registrar Habitación"}
            </h3>
            <form onSubmit={handleGuardarHabitacion} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Número de Cuarto
                  </label>
                  <input
                    type="text"
                    required
                    ref={primerInputRef}
                    value={numHab}
                    onChange={(e) => setNumHab(e.target.value)}
                    placeholder="Ej. 1401"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-semibold focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Tipo / Categoría
                  </label>
                  <select
                    value={tipoHab}
                    onChange={(e) => setTipoHab(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                  >
                    {tipos
                      .filter(
                        (t) =>
                          t.estatus !== "Inactivo" &&
                          Number(t.hotel_id) === Number(hotelIdHab),
                      )
                      .map((t, idx) => (
                        <option key={idx} value={t.nombre}>
                          {t.nombre}
                        </option>
                      ))}
                    {tipos.length === 0 && (
                      <option value="Estándar">Estándar (Defecto)</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Hotel Perteneciente
                </label>
                <select
                  value={hotelIdHab}
                  onChange={(e) => {
                    setHotelIdHab(Number(e.target.value));
                    setZonaIdHab(0);
                  }}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                >
                  {hoteles.map((h) => (
                    <option key={h.id} value={h.id}>
                      🏨 {h.alias || h.nombre} (ID {h.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Zona Asignada por Defecto
                </label>
                <select
                  value={zonaIdHab}
                  onChange={(e) => setZonaIdHab(Number(e.target.value))}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-400 focus:outline-none cursor-pointer"
                >
                  <option value={0}>-- Sin Asignar (General) --</option>
                  {zonas
                    .filter((z) => Number(z.hotel_id) === Number(hotelIdHab))
                    .map((z) => (
                      <option key={z.id} value={z.id}>
                        🗺️ {z.nombre}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
                <button
                  type="button"
                  onClick={() => setModalHab(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md disabled:opacity-50 text-sm"
                >
                  {guardando ? "Guardando..." : "Guardar Habitación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ModalRecetaBlancos
        isOpen={modalReceta}
        onClose={() => setModalReceta(false)}
        tipoHabitacion={tipoSeleccionadoParaReceta}
        token={token}
      />
    </div>
  );
}
