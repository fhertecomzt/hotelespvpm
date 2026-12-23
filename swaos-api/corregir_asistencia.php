<?php
// corregir_asistencia.php
ini_set('display_errors', 0);
error_reporting(0);
date_default_timezone_set('America/Mazatlan');

require_once 'auth.php';
require_once 'db.php';

header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");

$rawBody = file_get_contents("php://input");
$data = json_decode($rawBody, true);
if (!is_array($data)) {
  $data = $_POST;
}

$asistencia_id = intval($data['id'] ?? 0);
$hora_entrada = (isset($data['hora_entrada']) && trim((string)$data['hora_entrada']) !== '')
  ? trim((string)$data['hora_entrada'])
  : null;
$hora_salida = (isset($data['hora_salida']) && trim((string)$data['hora_salida']) !== '')
  ? trim((string)$data['hora_salida'])
  : null;
$motivo = trim((string)($data['motivo'] ?? ''));

$longitudMotivo = function_exists('mb_strlen')
  ? mb_strlen($motivo, 'UTF-8')
  : strlen($motivo);

if ($asistencia_id <= 0 || $longitudMotivo < 5) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'El ID y un motivo de corrección (mínimo 5 caracteres) son obligatorios.'
  ]);
  exit;
}

// 1. Resolver usuario autenticado desde el JWT validado por auth.php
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

$rol_editor = trim((string)($payload['rol'] ?? $payload['role'] ?? ''));
$permisos_editor = $payload['permisos'] ?? [];
if (is_string($permisos_editor)) {
  $decoded = json_decode($permisos_editor, true);
  $permisos_editor = is_array($decoded) ? $decoded : [];
}

// 2. Consultar rol, permisos y estatus vigentes en BD
if ($editor_id > 0 && isset($pdo)) {
  $stmtAuth = $pdo->prepare("SELECT rol, permisos, estatus FROM usuarios WHERE id = ? LIMIT 1");
  $stmtAuth->execute([$editor_id]);
  $usrAuth = $stmtAuth->fetch(PDO::FETCH_ASSOC);

  if (!$usrAuth || ($usrAuth['estatus'] ?? 'Activo') !== 'Activo') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Usuario inactivo o no encontrado.']);
    exit;
  }

  $rol_editor = trim((string)($usrAuth['rol'] ?? $rol_editor));
  $permisos_bd = json_decode($usrAuth['permisos'] ?? '[]', true);
  if (is_array($permisos_bd)) {
    $permisos_editor = $permisos_bd;
  }
}

// 3. Validar rol base o permiso granular edit_asistencias
$roles_permitidos = ['Superusuario', 'Administrador'];
$tiene_permiso_edit = false;
if (is_array($permisos_editor)) {
  if (array_key_exists('edit_asistencias', $permisos_editor)) {
    $tiene_permiso_edit = (bool)$permisos_editor['edit_asistencias'];
  } else {
    $tiene_permiso_edit = in_array('edit_asistencias', $permisos_editor, true);
  }
}

$puede_editar = in_array($rol_editor, $roles_permitidos, true) || $tiene_permiso_edit;

if ($editor_id <= 0 || !$puede_editar) {
  http_response_code(403);
  echo json_encode([
    'success' => false,
    'message' => 'No tienes permiso para editar registros de asistencia.'
  ]);
  exit;
}

try {
  $pdo->beginTransaction();

  // 1. Obtener el registro actual y el horario oficial del empleado
  $stmt = $pdo->prepare("
    SELECT a.*, u.hora_entrada AS oficial_entrada, u.hora_salida AS oficial_salida, u.minutos_tolerancia
    FROM asistencias a
    JOIN usuarios u ON a.usuario_id = u.id
    WHERE a.id = ?
    FOR UPDATE
  ");
  $stmt->execute([$asistencia_id]);
  $registro = $stmt->fetch(PDO::FETCH_ASSOC);

  if (!$registro) {
    $pdo->rollBack();
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Registro no encontrado.']);
    exit;
  }

  $ts_in = $hora_entrada ? strtotime($hora_entrada) : false;
  $ts_out = $hora_salida ? strtotime($hora_salida) : false;

  $h_in_final = ($ts_in !== false) ? date('H:i:s', $ts_in) : $registro['hora_entrada'];
  $h_out_final = ($ts_out !== false) ? date('H:i:s', $ts_out) : $registro['hora_salida'];
  $fecha_registro = $registro['fecha'];

  $estatus_entrada = $registro['estatus_entrada'];
  $minutos_retardo = intval($registro['minutos_retardo']);
  $estatus_salida = $registro['estatus_salida'];
  $minutos_anticipada = intval($registro['minutos_salida_anticipada']);
  $horas_extras = intval($registro['horas_extras']);
  $minutos_trabajados = intval($registro['minutos_trabajados']);

  // 2. RECALCULAR ENTRADA
  if ($ts_in !== false && !empty($registro['oficial_entrada'])) {
    $estatus_entrada = "A Tiempo";
    $minutos_retardo = 0;
    $oficial_in = strtotime($registro['oficial_entrada']);
    $dif_in = round(($ts_in - $oficial_in) / 60);

    if ($dif_in > intval($registro['minutos_tolerancia'])) {
      $estatus_entrada = "Retardo";
      $minutos_retardo = $dif_in;
    }
  }

  // 3. RECALCULAR SALIDA Y TOTAL TRABAJADO (Soporte Turnos Nocturnos)
  if ($h_out_final && $h_in_final) {
    $timestamp_entrada = strtotime("$fecha_registro $h_in_final");
    $fecha_salida = $fecha_registro;
    if (strtotime($h_out_final) < strtotime($h_in_final)) {
      $fecha_salida = date('Y-m-d', strtotime("$fecha_registro +1 day"));
    }

    $timestamp_salida = strtotime("$fecha_salida $h_out_final");
    $minutos_trabajados = ($timestamp_salida > $timestamp_entrada)
      ? round(($timestamp_salida - $timestamp_entrada) / 60)
      : 0;

    if (!empty($registro['oficial_salida'])) {
      $estatus_salida = "A Tiempo";
      $minutos_anticipada = 0;
      $horas_extras = 0;

      $timestamp_oficial_salida = strtotime("$fecha_salida " . $registro['oficial_salida']);
      $dif_out = round(($timestamp_salida - $timestamp_oficial_salida) / 60);

      if ($dif_out < 0) {
        $estatus_salida = "Salida Anticipada";
        $minutos_anticipada = abs($dif_out);
      } elseif ($dif_out >= 60) {
        $horas_extras = floor($dif_out / 60);
      }
    }
  }

  // 4. Respaldo de marca original y método manual
  $hora_entrada_orig = $registro['hora_entrada_original'] ?? $registro['hora_entrada'];
  $hora_salida_orig = $registro['hora_salida_original'] ?? $registro['hora_salida'];
  $metodo_entrada = ($h_in_final !== $registro['hora_entrada']) ? 'manual' : ($registro['metodo_entrada'] ?? 'facial');
  $metodo_salida = ($h_out_final !== $registro['hora_salida']) ? 'manual' : ($registro['metodo_salida'] ?? null);

  $justificacion_previa = !empty($registro['justificacion']) ? $registro['justificacion'] . " | " : "";
  $nueva_justificacion = $justificacion_previa . "Ajuste {$rol_editor}: " . $motivo;

  // 5. Actualizar asistencias
  $stmtUpd = $pdo->prepare("
    UPDATE asistencias
    SET hora_entrada = ?,
        hora_entrada_original = ?,
        hora_salida = ?,
        hora_salida_original = ?,
        metodo_entrada = ?,
        metodo_salida = ?,
        estatus_entrada = ?,
        estatus_salida = ?,
        minutos_retardo = ?,
        minutos_salida_anticipada = ?,
        horas_extras = ?,
        minutos_trabajados = ?,
        justificacion = ?
    WHERE id = ?
  ");
  $stmtUpd->execute([
    $h_in_final,
    $hora_entrada_orig,
    $h_out_final,
    $hora_salida_orig,
    $metodo_entrada,
    $metodo_salida,
    $estatus_entrada,
    $estatus_salida,
    $minutos_retardo,
    $minutos_anticipada,
    $horas_extras,
    $minutos_trabajados,
    $nueva_justificacion,
    $asistencia_id
  ]);

  // 6. Registrar cambios puntuales en asistencias_auditoria
  $ip_origen = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? null;
  if ($ip_origen && strpos($ip_origen, ',') !== false) {
    $ip_origen = trim(explode(',', $ip_origen)[0]);
  }

  $stmtAud = $pdo->prepare("
    INSERT INTO asistencias_auditoria
      (asistencia_id, sucursal_id, accion, campo, valor_anterior, valor_nuevo, motivo, editado_por, rol_editor, ip_origen)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ");

  $sucursal_id = intval($registro['sucursal_id'] ?? $registro['hotel_id'] ?? 0);
  $cambios = [
    ['editar_entrada', 'hora_entrada', $registro['hora_entrada'], $h_in_final],
    ['editar_salida', 'hora_salida', $registro['hora_salida'], $h_out_final],
    ['justificar', 'estatus_entrada', $registro['estatus_entrada'], $estatus_entrada],
    ['justificar', 'estatus_salida', $registro['estatus_salida'], $estatus_salida],
  ];

  $hubo_cambio = false;
  foreach ($cambios as [$accion, $campo, $antes, $despues]) {
    if ((string)$antes !== (string)$despues) {
      $stmtAud->execute([
        $asistencia_id,
        $sucursal_id,
        $accion,
        $campo,
        $antes,
        $despues,
        $motivo,
        $editor_id,
        $rol_editor,
        $ip_origen
      ]);
      $hubo_cambio = true;
    }
  }

  if (!$hubo_cambio) {
    $stmtAud->execute([
      $asistencia_id,
      $sucursal_id,
      'justificar',
      'justificacion',
      $registro['justificacion'],
      $nueva_justificacion,
      $motivo,
      $editor_id,
      $rol_editor,
      $ip_origen
    ]);
  }

  $pdo->commit();
  echo json_encode([
    'success' => true,
    'message' => 'Corrección aplicada y registrada en auditoría.'
  ]);
} catch (Exception $e) {
  if ($pdo->inTransaction()) {
    $pdo->rollBack();
  }
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Error SQL: ' . $e->getMessage()]);
}
