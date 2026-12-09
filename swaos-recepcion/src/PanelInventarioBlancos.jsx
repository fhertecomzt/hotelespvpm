import React, { useState, useEffect } from "react";
import { alertaToast } from "./utils";
import HistorialBlancos from "./HistorialBlancos";

const API_URL = "/sistema/swaos-api";

export default function PanelInventarioBlancos({ token }) {
  const [stockZonas, setStockZonas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalResurtido, setModalResurtido] = useState(false);

  const [vistaActiva, setVistaActiva] = useState("stock"); // "stock" | "bitacora"
  const [recargaHistorial, setRecargaHistorial] = useState(0);

  // Estados para el formulario de resurtido
  const [zonasDisponibles, setZonasDisponibles] = useState([]);
  const [catalogoBlancos, setCatalogoBlancos] = useState([]);
  const [zonaIdResurtido, setZonaIdResurtido] = useState("");
  const [blancoIdResurtido, setBlancoIdResurtido] = useState("");
  const [cantidadResurtido, setCantidadResurtido] = useState(10);
  const [guardando, setGuardando] = useState(false);

  const cargarInventario = () => {
    setCargando(true);
    fetch(`${API_URL}/api_inventario_stock.php?accion=obtener_stock`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setStockZonas(res.stock || []);
          setZonasDisponibles(res.zonas || []);
          setCatalogoBlancos(res.catalogo || []);
        } else {
          alertaToast("error", "No se pudo cargar el stock de blancos");
        }
        setCargando(false);
      })
      .catch(() => {
        alertaToast("error", "Error de red al consultar inventario");
        setCargando(false);
      });
  };

  useEffect(() => {
    cargarInventario();
  }, [token]);

  // FUNCIÓN PARA ABRIR EL MODAL LIMPIO
  const abrirModalResurtido = () => {
    setZonaIdResurtido("");
    setBlancoIdResurtido("");
    setCantidadResurtido(10);
    setModalResurtido(true);
  };

  const handleGuardarResurtido = (e) => {
    e.preventDefault();
    if (!navigator.onLine) {
      alertaToast("error", "⚡ Sin conexión a internet.");
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/api_inventario_stock.php`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        accion: "registrar_resurtido",
        zona_id: zonaIdResurtido,
        blanco_id: blancoIdResurtido,
        cantidad: cantidadResurtido,
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          setModalResurtido(false);
          // Limpiamos los campos al terminar con éxito
          setZonaIdResurtido("");
          setBlancoIdResurtido("");
          setCantidadResurtido(10);
          cargarInventario();
          setRecargaHistorial((prev) => prev + 1);
        } else {
          alertaToast("error", res.message);
        }
      })
      .catch(() => {
        setGuardando(false);
        alertaToast("error", "Error al registrar el resurtido");
      });
  };

  if (cargando) {
    return (
      <div className="text-center py-12 text-slate-400 font-bold animate-pulse">
        Cargando inventario y niveles de zonas...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
            <span>🧺</span> Control de Inventario y Blancos por Zona
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            Supervisa en tiempo real las existencias de ropa blanca en cada zona
            y registra las entradas de lavandería.
          </p>
        </div>
        <button
          onClick={abrirModalResurtido}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-md text-xs transition-transform active:scale-95 flex items-center gap-2"
        >
          <span>➕</span> Registrar Resurtido / Entrada
        </button>
      </div>

      {/* Sub-pestañas del almacén */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit">
        <button
          type="button"
          onClick={() => setVistaActiva("stock")}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            vistaActiva === "stock"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
          }`}
        >
          <span>📍</span> Stock por Zonas
        </button>

        <button
          type="button"
          onClick={() => setVistaActiva("bitacora")}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            vistaActiva === "bitacora"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
          }`}
        >
          <span>📜</span> Bitácora (Resurtidos y Consumos)
        </button>
      </div>

      {vistaActiva === "stock" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {stockZonas.map((zonaGroup) => (
            <div
              key={zonaGroup.zona_id}
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700"
            >
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-3 mb-4">
                <h3 className="text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <span>📍</span> {zonaGroup.zona_nombre}
                </h3>
                <span className="text-[10px] font-black uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-800">
                  Zona Activa
                </span>
              </div>

              <div className="space-y-2.5">
                {zonaGroup.items.map((item) => (
                  <div
                    key={item.blanco_id}
                    className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800"
                  >
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {item.nombre}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-black px-3 py-1 rounded-xl ${
                          item.stock_actual <= 3
                            ? "bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white"
                        }`}
                      >
                        {item.stock_actual} pzas
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <HistorialBlancos
          token={token}
          zonas={zonasDisponibles}
          recargarTrigger={recargaHistorial}
        />
      )}

      {modalResurtido && (
        <div
          onClick={() => setModalResurtido(false)}
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
              <span>📦</span> Registrar Resurtido de Lavandería
            </h3>

            <form onSubmit={handleGuardarResurtido} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Zona Destino
                </label>
                <select
                  value={zonaIdResurtido}
                  onChange={(e) => setZonaIdResurtido(e.target.value)}
                  required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-xl p-3 text-xs font-bold focus:outline-none"
                >
                  <option value="">Selecciona una zona...</option>
                  {zonasDisponibles.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Artículo Blanco
                </label>
                <select
                  value={blancoIdResurtido}
                  onChange={(e) => setBlancoIdResurtido(e.target.value)}
                  required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-xl p-3 text-xs font-bold focus:outline-none"
                >
                  <option value="">Selecciona un artículo...</option>
                  {catalogoBlancos.map((b) => (
                    <option key={b.blanco_id} value={b.blanco_id}>
                      {b.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Cantidad a Agregar
                </label>
                <input
                  type="number"
                  min="1"
                  value={cantidadResurtido}
                  onChange={(e) => setCantidadResurtido(e.target.value)}
                  required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-xl p-3 text-xs font-black focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
                <button
                  type="button"
                  onClick={() => setModalResurtido(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md text-xs disabled:opacity-50"
                >
                  {guardando ? "Registrando..." : "Confirmar Resurtido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
