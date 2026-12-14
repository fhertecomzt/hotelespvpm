<?php
// guardar_usuario.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';

header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");

try {
  // Autocuración: Asegurar columnas necesarias
  try {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN estatus VARCHAR(20) DEFAULT 'Activo'");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN permisos JSON DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN minutos_tolerancia INT DEFAULT 15");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN foto_perfil_url VARCHAR(255) DEFAULT NULL");
  } catch (Exception $e) {
  }
  try {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN descriptor_facial LONGTEXT DEFAULT NULL");
  } catch (Exception $e) {
  }

  $cols = $pdo->query("SHOW COLUMNS FROM usuarios")->fetchAll(PDO::FETCH_COLUMN);
  $col_pass = null;
  foreach (['password', 'password_hash', 'contrasena', 'clave', 'pass', 'hash'] as $posible) {
    if (in_array($posible, $cols)) {
      $col_pass = $posible;
      break;
    }
  }
  if (!$col_pass) {
    $pdo->exec("ALTER TABLE usuarios ADD COLUMN password VARCHAR(255) DEFAULT NULL");
    $col_pass = 'password';
  }

  // SOPORTE HÍBRIDO: Detectar si viene como JSON o como FormData (Archivos)
  $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
  $is_json = strpos($contentType, 'application/json') !== false;
  if ($is_json) {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
  } else {
    $data = $_POST;
    if (isset($data['permisos']) && is_string($data['permisos'])) {
      $data['permisos'] = json_decode($data['permisos'], true);
    }
  }

  $id = intval($data['id'] ?? 0);
  $nombre = trim($data['nombre'] ?? '');
  $primer_apellido = trim($data['primer_apellido'] ?? '');
  $segundo_apellido = trim($data['segundo_apellido'] ?? '');
  $email = trim($data['email'] ?? '');
  $password = trim($data['password'] ?? '');
  $rol = trim($data['rol'] ?? 'Camarista');
  $hotel_base_id = intval($data['hotel_base_id'] ?? 1);
  $hora_entrada = $data['hora_entrada'] ?? null;
  $hora_salida  = $data['hora_salida'] ?? null;
  $estatus = trim($data['estatus'] ?? 'Activo');
  $minutos_tolerancia = intval($data['minutos_tolerancia'] ?? 15);
  $rol_solicitante = trim($data['rol_solicitante'] ?? '');
  $permisos_arreglo = isset($data['permisos']) && is_array($data['permisos']) ? $data['permisos'] : [];
  $permisos_json = json_encode($permisos_arreglo);
  $dias_descanso = $data['dias_descanso'] ?? '[]';
  // ATRAPAMOS EL INTERRUPTOR DE EXENCIÓN DE ASISTENCIA
  $exento_asistencia = intval($data['exento_asistencia'] ?? 0);
  // FECHA DE CUMPLEAÑOS Y ANIVERSARIO
  $fecha_nacimiento = !empty($data['fecha_nacimiento']) ? $data['fecha_nacimiento'] : null;
  $fecha_ingreso = !empty($data['fecha_ingreso']) ? $data['fecha_ingreso'] : null;

  // =========================================================================
  // PROCESAMIENTO DE LA FOTO MAESTRO (RECONOCIMIENTO FACIAL)
  // =========================================================================
  $foto_perfil_url = null;
  $descriptor_facial = null;
  $subio_foto_nueva = false;

  // Si estamos editando, conservamos foto y descriptor previos por defecto
  if ($id > 0) {
    $stmtFoto = $pdo->prepare("SELECT foto_perfil_url, descriptor_facial FROM usuarios WHERE id = ?");
    $stmtFoto->execute([$id]);
    $previo = $stmtFoto->fetch(PDO::FETCH_ASSOC);
    if ($previo) {
      $foto_perfil_url = $previo['foto_perfil_url'] ?? null;
      $descriptor_facial = $previo['descriptor_facial'] ?? null;
    }
  }

  // Si se subió un archivo nuevo
  if (isset($_FILES['foto_rostro']) && $_FILES['foto_rostro']['error'] === UPLOAD_ERR_OK) {
    $subio_foto_nueva = true;

    // CAPTURAR EL ID Y BORRAR LA FOTO VIEJA
    $usuario_id = $_POST['id'] ?? ($id > 0 ? $id : null);
    if ($usuario_id) {
      $stmtVieja = $pdo->prepare("SELECT foto_perfil_url FROM usuarios WHERE id = ?");
      $stmtVieja->execute([$usuario_id]);
      $rutaVieja = $stmtVieja->fetchColumn();

      if ($rutaVieja && file_exists(__DIR__ . '/' . $rutaVieja)) {
        unlink(__DIR__ . '/' . $rutaVieja);
      }
    }

    $ext = pathinfo($_FILES['foto_rostro']['name'], PATHINFO_EXTENSION);
    $filename = 'rostro_usr_' . time() . '_' . rand(1000, 9999) . '.' . $ext;

    $upload_dir = __DIR__ . '/evidencias/rostros/';
    if (!is_dir($upload_dir)) mkdir($upload_dir, 0777, true);

    if (move_uploaded_file($_FILES['foto_rostro']['tmp_name'], $upload_dir . $filename)) {
      $foto_perfil_url = 'evidencias/rostros/' . $filename;
    }
  }

  // Si viene descriptor_facial desde el frontend, normalizarlo a string JSON
  if (!empty($data['descriptor_facial'])) {
    $descriptor_facial = is_string($data['descriptor_facial'])
      ? $data['descriptor_facial']
      : json_encode($data['descriptor_facial']);
  } elseif ($subio_foto_nueva) {
    // Si subió foto nueva pero no llegó descriptor, lo limpiamos para no dejar uno viejo
    $descriptor_facial = null;
  }

  // 🛡️ CANDADOS DE SEGURIDAD
  if ($rol === 'Superusuario' && $rol_solicitante !== 'Superusuario') {
    echo json_encode(['success' => false, 'message' => '🛑 Bloqueo: No tienes autorización para crear cuentas de Superusuario.']);
    exit;
  }
  if ($rol === 'Administrador' && !in_array($rol_solicitante, ['Superusuario', 'Administrador'])) {
    echo json_encode(['success' => false, 'message' => '🛑 Bloqueo: Nivel insuficiente para crear cuentas de Administrador.']);
    exit;
  }
  if (in_array('gestionar_hoteles', $permisos_arreglo) && $rol_solicitante !== 'Superusuario') {
    echo json_encode(['success' => false, 'message' => '🛑 Bloqueo: Solo un Superusuario puede otorgar acceso SaaS.']);
    exit;
  }

  if (empty($nombre) || empty($email)) {
    echo json_encode(['success' => false, 'message' => 'Nombre y correo son obligatorios.']);
    exit;
  }

  // VALIDACIÓN ANTI-DUPLICADOS
  $stmtCheck = $pdo->prepare("SELECT id FROM usuarios WHERE email = ? AND id != ?");
  $stmtCheck->execute([$email, $id]);
  if ($stmtCheck->rowCount() > 0) {
    echo json_encode(['success' => false, 'message' => 'Ese correo electrónico ya está registrado.']);
    exit;
  }

  if ($id > 0) {
    if (!empty($password)) {
      $hash = password_hash($password, PASSWORD_DEFAULT);
      $stmt = $pdo->prepare("UPDATE usuarios SET nombre=?, primer_apellido=?, segundo_apellido=?, email=?, $col_pass=?, rol=?, hotel_base_id=?, hora_entrada=?, hora_salida=?, estatus=?, permisos=?, minutos_tolerancia=?, foto_perfil_url=?, descriptor_facial=?, dias_descanso=?, exento_asistencia=?, fecha_nacimiento=?, fecha_ingreso=? WHERE id=?");
      $stmt->execute([$nombre, $primer_apellido, $segundo_apellido, $email, $hash, $rol, $hotel_base_id, $hora_entrada, $hora_salida, $estatus, $permisos_json, $minutos_tolerancia, $foto_perfil_url, $descriptor_facial, $dias_descanso, $exento_asistencia, $fecha_nacimiento, $fecha_ingreso, $id]);
    } else {
      $stmt = $pdo->prepare("UPDATE usuarios SET nombre=?, primer_apellido=?, segundo_apellido=?, email=?, rol=?, hotel_base_id=?, hora_entrada=?, hora_salida=?, estatus=?, permisos=?, minutos_tolerancia=?, foto_perfil_url=?, descriptor_facial=?, dias_descanso=?, exento_asistencia=?, fecha_nacimiento=?, fecha_ingreso=? WHERE id=?");
      $stmt->execute([$nombre, $primer_apellido, $segundo_apellido, $email, $rol, $hotel_base_id, $hora_entrada, $hora_salida, $estatus, $permisos_json, $minutos_tolerancia, $foto_perfil_url, $descriptor_facial, $dias_descanso, $exento_asistencia, $fecha_nacimiento, $fecha_ingreso, $id]);
    }
    echo json_encode(['success' => true, 'message' => 'Empleado actualizado con éxito.']);
  } else {
    $hash = password_hash(empty($password) ? '123456' : $password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO usuarios (nombre, primer_apellido, segundo_apellido, email, $col_pass, rol, hotel_base_id, hora_entrada, hora_salida, estatus, permisos, minutos_tolerancia, foto_perfil_url, descriptor_facial, dias_descanso, exento_asistencia, fecha_nacimiento, fecha_ingreso) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([$nombre, $primer_apellido, $segundo_apellido, $email, $hash, $rol, $hotel_base_id, $hora_entrada, $hora_salida, $estatus, $permisos_json, $minutos_tolerancia, $foto_perfil_url, $descriptor_facial, $dias_descanso, $exento_asistencia, $fecha_nacimiento, $fecha_ingreso]);
    echo json_encode(['success' => true, 'message' => 'Nuevo empleado creado con éxito.']);
  }
} catch (Exception $e) {
  echo json_encode(['success' => false, 'message' => 'Error SQL: ' . $e->getMessage()]);
}
