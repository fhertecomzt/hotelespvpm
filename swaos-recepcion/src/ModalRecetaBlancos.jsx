import React, { useState, useEffect } from "react";
import { alertaToast } from "./utils";

const API_URL = "/sistema/swaos-api";

export default function ModalRecetaBlancos({
  isOpen,
  onClose,
  tipoHabitacion,
  token,
}) {
  const [recetaBlancosItems, setRecetaBlancosItems] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (isOpen && tipoHabitacion) {
      // Consultamos la receta actual para este tipo de habitación
      fetch(
        `${API_URL}/api_recetas_blancos.php?accion=leer_receta&tipo_habitacion_id=${tipoHabitacion.id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      )
        .then((res) => res.json())
        .then((res) => {
          if (res.success) {
            setRecetaBlancosItems(res.receta || []);
          } else {
            alertaToast("error", "No se pudo cargar la receta de blancos");
          }
        })
        .catch(() => alertaToast("error", "Error de red al consultar receta"));
    }
  }, [isOpen, tipoHabitacion, token]);

  if (!isOpen) return null;

  const handleCambioCantidadReceta = (blancoId, nuevaCantidad) => {
    setRecetaBlancosItems((prev) =>
      prev.map((item) =>
        item.blanco_id === blancoId
          ? { ...item, cantidad: Math.max(0, parseInt(nuevaCantidad) || 0) }
          : item,
      ),
    );
  };

  const handleGuardarRecetaBlancos = (e) => {
    e.preventDefault();
    if (!navigator.onLine) {
      alertaToast("error", "⚡ Sin conexión a internet.");
      return;
    }

    setGuardando(true);
    fetch(`${API_URL}/api_recetas_blancos.php`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        accion: "guardar_receta",
        tipo_habitacion_id: tipoHabitacion.id,
        items: recetaBlancosItems,
      }),
    })
      .then((res) => res.json())
      .then((res) => {
        setGuardando(false);
        if (res.success) {
          alertaToast("success", res.message);
          onClose();
        } else {
          alertaToast("error", res.message);
        }
      })
      .catch(() => {
        setGuardando(false);
        alertaToast("error", "Error al guardar la receta de blancos");
      });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
    >
      <div
        className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-700 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-xl font-black text-slate-800 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-3 mb-4 flex items-center gap-2">
          <span>🧺</span> Receta Estándar: {tipoHabitacion?.nombre}
        </h3>
        <p className="text-xs text-slate-400 mb-4 font-semibold">
          Define cuántas piezas de ropa blanca se descontarán automáticamente
          del inventario de la zona cada vez que una habitación de este tipo
          sufra una <b>Salida Confirmada</b>.
        </p>

        <form onSubmit={handleGuardarRecetaBlancos} className="space-y-4">
          <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
            {recetaBlancosItems.map((item) => (
              <div
                key={item.blanco_id}
                className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {item.nombre}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={item.cantidad}
                    onChange={(e) =>
                      handleCambioCantidadReceta(item.blanco_id, e.target.value)
                    }
                    className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white rounded-lg p-1.5 text-center text-sm font-black focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                  />
                  <span className="text-xs text-slate-400 font-bold">pzas</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-700 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-200 font-bold py-3 rounded-xl text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md disabled:opacity-50 text-sm"
            >
              {guardando ? "Guardando..." : "Guardar Receta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
