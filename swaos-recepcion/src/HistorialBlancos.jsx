import React, { useState, useEffect, useCallback } from "react";
import { alertaToast } from "./utils";

const API_URL = "/sistema/swaos-api";
const POR_PAGINA = 10;

export default function HistorialBlancos({
  token,
  zonas = [],
  recargarTrigger = 0,
}) {
  const [subVista, setSubVista] = useState("resurtidos"); // "resurtidos" | "consumos"
  const [zonaFiltro, setZonaFiltro] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);

  const [resurtidos, setResurtidos] = useState([]);
  const [consumos, setConsumos] = useState([]);
  const [resumen, setResumen] = useState({
    total_piezas_surtidas: 0,
    total_piezas_consumidas: 0,
  });
  const [cargando, setCargando] = useState(true);

  const cargarHistorial = useCallback(() => {
    setCargando(true);
    const params = new URLSearchParams();
    if (zonaFiltro) params.append("zona_id", zonaFiltro);
    if (fechaInicio) params.append("fecha_inicio", fechaInicio);
    if (fechaFin) params.append("fecha_fin", fechaFin);

    const qs = params.toString() ? `?${params.toString()}` : "";
    fetch(`${API_URL}/api_historial_blancos.php${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setResurtidos(res.resurtidos || []);
          setConsumos(res.consumos || []);
          if (res.resumen) setResumen(res.resumen);
        } else {
          alertaToast("error", res.message || "No se pudo cargar el historial");
        }
        setCargando(false);
      })
      .catch(() => {
        alertaToast("error", "Error de red al consultar bitácora");
        setCargando(false);
      });
  }, [token, zonaFiltro, fechaInicio, fechaFin]);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  useEffect(() => {
    if (recargarTrigger > 0) {
      cargarHistorial();
    }
  }, [recargarTrigger, cargarHistorial]);

  useEffect(() => {
    setPaginaActual(1);
  }, [subVista, zonaFiltro, fechaInicio, fechaFin, recargarTrigger]);

  const limpiarFiltros = () => {
    setZonaFiltro("");
    setFechaInicio("");
    setFechaFin("");
    setPaginaActual(1);
  };

  const listaActiva = subVista === "resurtidos" ? resurtidos : consumos;
  const totalPaginas = Math.max(1, Math.ceil(listaActiva.length / POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioIdx = (paginaSegura - 1) * POR_PAGINA;
  const registrosPagina = listaActiva.slice(inicioIdx, inicioIdx + POR_PAGINA);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-5">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
        <div>
          <h3 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
            <span>📜</span> Bitácora de Resurtidos y Consumos
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Consulta entradas registradas a zonas y movimientos de consumo por
            fecha.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-slate-100 dark:bg-slate-900 p-1 rounded-xl flex gap-1">
            <button
              type="button"
              onClick={() => setSubVista("resurtidos")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                subVista === "resurtidos"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              📦 Resurtidos ({resurtidos.length})
            </button>
            <button
              type="button"
              onClick={() => setSubVista("consumos")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                subVista === "consumos"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              🧹 Consumos ({consumos.length})
            </button>
          </div>
          <button
            type="button"
            onClick={cargarHistorial}
            className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold px-3 py-2 rounded-xl text-xs"
          >
            🔄 Actualizar
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
        <select
          value={zonaFiltro}
          onChange={(e) => setZonaFiltro(e.target.value)}
          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="">📍 Todas las zonas</option>
          {zonas.map((z) => (
            <option key={z.id} value={z.id}>
              {z.nombre}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fechaInicio}
          onChange={(e) => setFechaInicio(e.target.value)}
          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
        />

        <input
          type="date"
          value={fechaFin}
          onChange={(e) => setFechaFin(e.target.value)}
          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
        />

        <button
          type="button"
          onClick={limpiarFiltros}
          className="bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
        >
          Limpiar filtros
        </button>
      </div>

      {/* Tarjetas rápidas de resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3.5 flex justify-between items-center">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            Total piezas surtidas (filtro actual)
          </span>
          <span className="text-lg font-black text-emerald-700 dark:text-emerald-300">
            +{resumen.total_piezas_surtidas} pzas
          </span>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 flex justify-between items-center">
          <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
            Total piezas descontadas (filtro actual)
          </span>
          <span className="text-lg font-black text-amber-700 dark:text-amber-300">
            -{resumen.total_piezas_consumidas} pzas
          </span>
        </div>
      </div>

      {cargando ? (
        <div className="text-center py-8 text-slate-400 text-xs font-bold animate-pulse">
          Cargando registros de bitácora...
        </div>
      ) : subVista === "resurtidos" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase border-b border-slate-200 dark:border-slate-700">
                <th className="p-3">Fecha</th>
                <th className="p-3">Zona</th>
                <th className="p-3">Artículo</th>
                <th className="p-3 text-right">Cantidad</th>
                <th className="p-3">Registró</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-xs font-semibold">
              {registrosPagina.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-slate-400">
                    No hay resurtidos registrados con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                registrosPagina.map((row, idx) => (
                  <tr
                    key={`${row.surtido_id}-${row.blanco_id || idx}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/30"
                  >
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.fecha_surtido}
                    </td>
                    <td className="p-3 font-bold text-slate-800 dark:text-white">
                      {row.zona_nombre}
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-200">
                      {row.blanco_nombre || "Sin detalle"}
                    </td>
                    <td className="p-3 text-right">
                      <span className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-lg font-black">
                        +{row.cantidad ?? 0} pzas
                      </span>
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      {row.usuario_nombre}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 text-[11px] font-black uppercase border-b border-slate-200 dark:border-slate-700">
                <th className="p-3">Fecha</th>
                <th className="p-3">Zona</th>
                <th className="p-3">Artículo</th>
                <th className="p-3">Tipo</th>
                <th className="p-3 text-right">Descuento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-xs font-semibold">
              {registrosPagina.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-slate-400">
                    Aún no hay movimientos de consumo registrados.
                  </td>
                </tr>
              ) : (
                registrosPagina.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/30"
                  >
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.fecha}
                    </td>
                    <td className="p-3 font-bold text-slate-800 dark:text-white">
                      {row.zona_nombre}
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-200">
                      {row.blanco_nombre}
                    </td>
                    <td className="p-3">
                      <span className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md text-[11px] font-bold">
                        {row.tipo_movimiento || "Consumo Limpieza"}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <span className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 px-2.5 py-1 rounded-lg font-black">
                        -{Math.abs(parseInt(row.cantidad || 0, 10))} pzas
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Paginador */}
      {!cargando && listaActiva.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-semibold">
            Mostrando {inicioIdx + 1}–
            {Math.min(inicioIdx + POR_PAGINA, listaActiva.length)} de{" "}
            {listaActiva.length} registros
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={paginaSegura <= 1}
              onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
            >
              ← Anterior
            </button>

            <span className="px-2.5 font-black text-slate-700 dark:text-slate-200">
              Página {paginaSegura} de {totalPaginas}
            </span>

            <button
              type="button"
              disabled={paginaSegura >= totalPaginas}
              onClick={() =>
                setPaginaActual((p) => Math.min(totalPaginas, p + 1))
              }
              className="px-3 py-1.5 rounded-xl font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
            >
              Siguiente →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
