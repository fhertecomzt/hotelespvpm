<?php
// actualizar_estatus.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';
header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");

// Leer el JSON entrante
$data = json_decode(file_get_contents("php://input"));

if (isset($data->habitacionId) && isset($data->nuevoEstatus)) {
  // Limpiar el prefijo 'h' que usamos en React
  $habitacion_id = str_replace('h', '', $data->habitacionId);
  $nuevo_estatus = $data->nuevoEstatus;

  // 1. Obtener información previa de la habitación (tipo, zona, estatus operativo anterior si se requiere)
  $stmtHabInfo = $pdo->prepare("SELECT h.*, t.id as tipo_id FROM habitaciones h LEFT JOIN tipos_habitacion t ON h.tipo = t.nombre WHERE h.id = ?");
  $stmtHabInfo->execute([$habitacion_id]);
  $info_habitacion = $stmtHabInfo->fetch(PDO::FETCH_ASSOC);

  $zona_id = intval($info_habitacion['zona_actual_id'] ?? 1);
  $tipo_habitacion_id = intval($info_habitacion['tipo_id'] ?? 0);

  // Actualizar el estatus operativo
  $stmt = $pdo->prepare("UPDATE habitaciones SET estatus_operativo = ? WHERE id = ?");

  if ($stmt->execute([$nuevo_estatus, $habitacion_id])) {

    // =========================================================================
    // 📦 MÓDULO DE INVENTARIO: DESCUENTO DE BLANCOS Y BITÁCORA AL QUEDAR "LIMPIA"
    // =========================================================================
    $estatus_lower = strtolower(trim($nuevo_estatus));
    if ($estatus_lower === 'limpia' || $estatus_lower === 'terminada') {
      try {
        $tipo_limpieza = isset($data->tipoLimpieza) ? $data->tipoLimpieza : 'Salida Confirmada';
        $solicitudes_extras = [];
        if (!empty($data->solicitudesExtras)) {
          $solicitudes_extras = $data->solicitudesExtras;
        } elseif (!empty($data->solicitudes_extras)) {
          $solicitudes_extras = $data->solicitudes_extras;
        }

        $usuario_mov_id = isset($data->usuarioId) ? intval($data->usuarioId) : (isset($data->usuario_id) ? intval($data->usuario_id) : 1);
        if ($usuario_mov_id <= 0) $usuario_mov_id = 1;

        $pdo->beginTransaction();

        $stmtLogConsumo = $pdo->prepare("
            INSERT INTO blancos_movimientos (zona_id, habitacion_id, blanco_id, usuario_id, cantidad, tipo_movimiento, fecha) 
            VALUES (?, ?, ?, ?, ?, ?, NOW())
        ");

        $stmtDescontar = $pdo->prepare("
            UPDATE zona_stock_blancos 
            SET stock_actual = GREATEST(0, stock_actual - ?) 
            WHERE zona_id = ? AND blanco_id = ?
        ");

        // 1. Receta estándar si es Salida Confirmada
        if (strcasecmp($tipo_limpieza, 'Salida Confirmada') === 0 && $tipo_habitacion_id > 0) {
          $stmtReceta = $pdo->prepare("SELECT blanco_id, cantidad FROM tipo_habitacion_receta_blancos WHERE tipo_habitacion_id = ?");
          $stmtReceta->execute([$tipo_habitacion_id]);
          $receta_blancos = $stmtReceta->fetchAll(PDO::FETCH_ASSOC);

          foreach ($receta_blancos as $item) {
            $blanco_id = intval($item['blanco_id']);
            $cant_a_descontar = intval($item['cantidad']);

            if ($blanco_id > 0 && $cant_a_descontar > 0) {
              $stmtDescontar->execute([$cant_a_descontar, $zona_id, $blanco_id]);
              $stmtLogConsumo->execute([$zona_id, $habitacion_id, $blanco_id, $usuario_mov_id, $cant_a_descontar, 'Salida Confirmada']);
            }
          }
        }

        // 2. Solicitudes extras
        if (!empty($solicitudes_extras)) {
          foreach ($solicitudes_extras as $extra) {
            $arr = is_array($extra) ? $extra : (array) $extra;
            $blanco_id = intval($arr['blanco_id'] ?? ($arr['blancoId'] ?? ($arr['id'] ?? 0)));
            $cant_a_descontar = intval($arr['cantidad'] ?? 0);

            if ($blanco_id > 0 && $cant_a_descontar > 0) {
              $stmtDescontar->execute([$cant_a_descontar, $zona_id, $blanco_id]);
              $stmtLogConsumo->execute([$zona_id, $habitacion_id, $blanco_id, $usuario_mov_id, $cant_a_descontar, 'Extra Camarista']);
            }
          }
        }

        $pdo->commit();
      } catch (Exception $eInv) {
        if ($pdo->inTransaction()) {
          $pdo->rollBack();
        }
      }
    }
    // =========================================================================

    // =========================================================================
    // INYECCIÓN SILENCIOSA PARA AUDITORÍA DE TIEMPOS (bitacora_limpieza)
    // =========================================================================
    try {
      $usuario_id = isset($data->usuarioId) ? intval($data->usuarioId) : (isset($data->usuario_id) ? intval($data->usuario_id) : 1);
      if ($usuario_id <= 0) $usuario_id = 1;

      $fecha_hoy = date('Y-m-d');
      $camarista_id_final = $usuario_id;

      try {
        $stmtRol = $pdo->prepare("SELECT rol FROM usuarios WHERE id = ?");
        $stmtRol->execute([$usuario_id]);
        $rol = strtolower(trim($stmtRol->fetchColumn() ?: ''));

        if ($rol !== 'camarista') {
          $stmtCam = $pdo->prepare("SELECT camarista_id FROM zonas WHERE id = ? AND camarista_id > 0 LIMIT 1");
          $stmtCam->execute([$zona_id]);
          $camZona = $stmtCam->fetchColumn();
          if ($camZona && intval($camZona) > 0) {
            $camarista_id_final = intval($camZona);
          }
        }
      } catch (Exception $eRol) {
      }

      if ($nuevo_estatus === 'En Proceso' || $nuevo_estatus === 'en_proceso' || $nuevo_estatus === 'Limpiando') {
        $sqlInsert = "INSERT INTO bitacora_limpieza (habitacion_id, usuario_id, zona_id_historico, fecha, hora_inicio, estatus_final) VALUES (?, ?, ?, ?, NOW(), 'En Proceso')";
        $stmtInsert = $pdo->prepare($sqlInsert);
        $stmtInsert->execute([$habitacion_id, $camarista_id_final, $zona_id, $fecha_hoy]);
      } elseif ($nuevo_estatus === 'Limpia' || $nuevo_estatus === 'limpia' || $nuevo_estatus === 'Terminada') {
        $stmtBuscar = $pdo->prepare("SELECT id, hora_inicio FROM bitacora_limpieza WHERE habitacion_id = ? AND hora_fin IS NULL ORDER BY id DESC LIMIT 1");
        $stmtBuscar->execute([$habitacion_id]);
        $registroAbierto = $stmtBuscar->fetch(PDO::FETCH_ASSOC);

        if ($registroAbierto) {
          $bitacora_id = $registroAbierto['id'];
          $sqlUpdate = "UPDATE bitacora_limpieza SET hora_fin = NOW(), duracion_minutos = TIMESTAMPDIFF(MINUTE, hora_inicio, NOW()), estatus_final = 'Limpia' WHERE id = ?";
          $stmtUpdate = $pdo->prepare($sqlUpdate);
          $stmtUpdate->execute([$bitacora_id]);
        } else {
          $sqlInsert = "INSERT INTO bitacora_limpieza (habitacion_id, usuario_id, zona_id_historico, fecha, hora_inicio, hora_fin, duracion_minutos, estatus_final) VALUES (?, ?, ?, ?, NOW(), NOW(), 1, 'Limpia')";
          $stmtInsert = $pdo->prepare($sqlInsert);
          $stmtInsert->execute([$habitacion_id, $camarista_id_final, $zona_id, $fecha_hoy]);
        }
      }
    } catch (Exception $eBitacora) {
    }
    // =========================================================================

    // Respuesta original intacta
    echo json_encode(['success' => true, 'message' => 'Estatus actualizado y blancos descontados']);
  } else {
    echo json_encode(['success' => false, 'message' => 'Error al actualizar el estatus']);
  }
} else {
  echo json_encode(['success' => false, 'message' => 'Datos incompletos']);
}
