<?php
// obtener_auditoria_asistencia.php
ini_set('display_errors', 0);
error_reporting(0);
date_default_timezone_set('America/Mazatlan');

require_once 'auth.php';
require_once 'db.php';

header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

$asistencia_id = intval($_GET['asistencia_id'] ?? 0);
if ($asistencia_id <= 0) {
  http_response_code(400);
  echo json_encode(['success' => false, 'message' => 'asistencia_id inválido.']);
  exit;
}

// Resolver usuario autenticado desde $datosToken (auth.php)
/** @var array<string, mixed>|null $datosToken */
$tokenData = (isset($datosToken) && is_array($datosToken)) ? $datosToken : [];
$payload = (isset($tokenData['data']) && is_array($tokenData['data']))
  ? $tokenData['data']
  : $tokenData;

$editor_id = intval(
  $payload['usuario_id']
    ?? $payload['user_id']
    ?? $payload['id']
    ?? $tokenData['usuario_id']
    ?? $tokenData['user_id']
    ?? $tokenData['id']
    ?? 0
);


$stmtAuth = $pdo->prepare("SELECT rol, permisos, estatus, hotel_base_id FROM usuarios WHERE id = ? LIMIT 1");
$stmtAuth->execute([$editor_id]);
$usrAuth = $stmtAuth->fetch(PDO::FETCH_ASSOC);

if (!$usrAuth || ($usrAuth['estatus'] ?? 'Activo') !== 'Activo') {
  http_response_code(403);
  echo json_encode(['success' => false, 'message' => 'Usuario no autorizado.']);
  exit;
}

$rol = trim((string)($usrAuth['rol'] ?? ''));
$permisos = json_decode($usrAuth['permisos'] ?? '[]', true);
if (!is_array($permisos)) {
  $permisos = [];
}

$tiene_permiso = in_array($rol, ['Superusuario', 'Administrador'], true)
  || (array_key_exists('edit_asistencias', $permisos)
    ? (bool)$permisos['edit_asistencias']
    : in_array('edit_asistencias', $permisos, true));

if (!$tiene_permiso) {
  http_response_code(403);
  echo json_encode(['success' => false, 'message' => 'Sin permiso para consultar auditoría.']);
  exit;
}

try {
  // 1. Datos base y marcas originales de la asistencia
  $stmtBase = $pdo->prepare("
  SELECT a.id, a.fecha, a.hora_entrada, a.hora_entrada_original, a.metodo_entrada,
         a.hora_salida, a.hora_salida_original, a.metodo_salida,
         a.estatus_entrada, a.estatus_salida, a.minutos_trabajados,
         a.hotel_id AS sucursal_id,
         u.nombre, u.primer_apellido, u.segundo_apellido
  FROM asistencias a
  JOIN usuarios u ON a.usuario_id = u.id
  WHERE a.id = ?
  LIMIT 1
");

  $stmtBase->execute([$asistencia_id]);
  $asistencia = $stmtBase->fetch(PDO::FETCH_ASSOC);

  if (!$asistencia) {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Asistencia no encontrada.']);
    exit;
  }

  // Aislamiento básico multi-tenant / sucursal
  if ($rol !== 'Superusuario') {
    $sucursal_usr = intval($usrAuth['hotel_base_id'] ?? 0);
    if ($sucursal_usr > 0 && intval($asistencia['sucursal_id']) !== $sucursal_usr) {
      http_response_code(403);
      echo json_encode(['success' => false, 'message' => 'No pertenece a tu sucursal/unidad.']);
      exit;
    }
  }

  // 2. Historial de cambios en asistencias_auditoria
  $stmtAud = $pdo->prepare("
    SELECT au.id, au.accion, au.campo, au.valor_anterior, au.valor_nuevo,
           au.motivo, au.editado_por, au.rol_editor, au.ip_origen, au.editado_en,
           TRIM(CONCAT_WS(' ', u.nombre, u.primer_apellido, u.segundo_apellido)) AS editor_nombre
    FROM asistencias_auditoria au
    LEFT JOIN usuarios u ON au.editado_por = u.id
    WHERE au.asistencia_id = ?
    ORDER BY au.editado_en DESC, au.id DESC
  ");
  $stmtAud->execute([$asistencia_id]);
  $historial = $stmtAud->fetchAll(PDO::FETCH_ASSOC);

  echo json_encode([
    'success' => true,
    'asistencia' => $asistencia,
    'historial' => $historial
  ]);
} catch (Exception $e) {
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Error al consultar auditoría: ' . $e->getMessage()]);
}
