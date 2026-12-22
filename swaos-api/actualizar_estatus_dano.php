<?php
// swaos-api/actualizar_estatus_dano.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';
header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");


try {
  $inputJSON = file_get_contents('php://input');
  $dataJSON = json_decode($inputJSON, true);
  $data = $dataJSON ?? $_POST;

  $reporte_id = intval($data['reporte_id'] ?? ($data['id'] ?? 0));
  $estatus = trim($data['estatus'] ?? ($data['nuevo_estatus'] ?? ''));
  $notas = trim($data['notas_resolucion'] ?? ($data['notas'] ?? ''));
  $diagnostico = trim($data['diagnostico'] ?? ''); // VARIABLE PARA EL MODAL "ATENDER"
  $resuelto_por = intval($data['resuelto_por'] ?? ($data['usuario_id'] ?? 1));

  if ($reporte_id <= 0 || empty($estatus)) {
    echo json_encode([
      'success' => false,
      'message' => 'Datos incompletos: Se requiere el ID del reporte y el nuevo estatus.'
    ]);
    exit;
  }

  // Prevención de errores si faltan columnas en BD
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN notas_resolucion TEXT DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN resuelto_por INT DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN fecha_resolucion DATETIME DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN foto_resolucion_url VARCHAR(255) DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN diagnostico TEXT DEFAULT NULL AFTER descripcion");
  } catch (Exception $e) {
  }
  // Aseguramos la columna de fecha_diagnostico
  try {
    $pdo->exec("ALTER TABLE reportes_danos ADD COLUMN fecha_diagnostico DATETIME DEFAULT NULL AFTER diagnostico");
  } catch (Exception $e) {
  }

  // Guardar en tu carpeta real: evidencias_danos/
  $foto_resolucion_sql = "";
  $params_foto = [];
  if (isset($_FILES['foto_resolucion']) && $_FILES['foto_resolucion']['error'] === UPLOAD_ERR_OK) {
    $directorio = 'evidencias_danos/';
    if (!is_dir($directorio)) {
      mkdir($directorio, 0777, true);
    }
    $nombre_archivo = 'res_' . $reporte_id . '_' . time() . '.webp';
    $ruta_destino = $directorio . $nombre_archivo;

    if (move_uploaded_file($_FILES['foto_resolucion']['tmp_name'], $ruta_destino)) {
      $foto_resolucion_sql = ", foto_resolucion_url = ?";
      $params_foto[] = $ruta_destino;
    }
  }

  // LÓGICA DE ACTUALIZACIÓN SEGÚN EL ESTATUS
  if ($estatus === 'Resuelto') {
    $sql = "UPDATE reportes_danos SET estatus = ?, notas_resolucion = ?, resuelto_por = ?, fecha_resolucion = NOW()" . $foto_resolucion_sql . " WHERE id = ?";
    $params = array_merge([$estatus, $notas, $resuelto_por], $params_foto, [$reporte_id]);
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
  } else if ($estatus === 'En Reparación') {
    // ACTUALIZADO: Guarda el texto capturado, el usuario y la FECHA DE DIAGNÓSTICO (NOW)
    $stmt = $pdo->prepare("UPDATE reportes_danos SET estatus = ?, diagnostico = ?, fecha_diagnostico = NOW(), resuelto_por = ? WHERE id = ?");
    $stmt->execute([$estatus, $diagnostico, $resuelto_por, $reporte_id]);
  } else {
    // Cualquier otro estatus
    $stmt = $pdo->prepare("UPDATE reportes_danos SET estatus = ?, resuelto_por = ? WHERE id = ?");
    $stmt->execute([$estatus, $resuelto_por, $reporte_id]);
  }

  echo json_encode([
    'success' => true,
    'message' => "Incidencia #$reporte_id actualizada correctamente a: $estatus"
  ]);
} catch (Exception $e) {
  echo json_encode([
    'success' => false,
    'message' => 'Error de base de datos: ' . $e->getMessage()
  ]);
}
