<?php
// api_recetas_blancos.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';
header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");


$accion = $_GET['accion'] ?? '';
$data = json_decode(file_get_contents("php://input"), true);
if (empty($accion) && isset($data['accion'])) {
  $accion = $data['accion'];
}

try {
  // 1. LEER LA RECETA DE UN TIPO DE HABITACIÓN
  if ($accion === 'leer_receta') {
    $tipo_habitacion_id = intval($_GET['tipo_habitacion_id'] ?? 0);

    // Traemos todos los blancos del catálogo y su cantidad en la receta (si la tienen)
    $stmt = $pdo->prepare("
            SELECT b.id as blanco_id, b.nombre, 
                   COALESCE(r.cantidad, 0) as cantidad
            FROM blancos_catalogo b
            LEFT JOIN tipo_habitacion_receta_blancos r 
              ON b.id = r.blanco_id AND r.tipo_habitacion_id = ?
            WHERE b.estatus = 'Activo'
        ");
    $stmt->execute([$tipo_habitacion_id]);
    $receta = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode(['success' => true, 'receta' => $receta]);
    exit;
  }

  // 2. GUARDAR / ACTUALIZAR LA RECETA
  if ($accion === 'guardar_receta') {
    $tipo_habitacion_id = intval($data['tipo_habitacion_id'] ?? 0);
    $items = $data['items'] ?? []; // Array de [ 'blanco_id' => X, 'cantidad' => Y ]

    if ($tipo_habitacion_id <= 0) {
      echo json_encode(['success' => false, 'message' => 'ID de tipo de habitación inválido.']);
      exit;
    }

    $pdo->beginTransaction();

    // Borramos la receta anterior para reescribirla limpia con los nuevos valores (incluyendo ceros)
    $stmtDel = $pdo->prepare("DELETE FROM tipo_habitacion_receta_blancos WHERE tipo_habitacion_id = ?");
    $stmtDel->execute([$tipo_habitacion_id]);

    // Insertamos TODOS los ítems, permitiendo guardar cantidades de 0 o más
    $stmtIns = $pdo->prepare("INSERT INTO tipo_habitacion_receta_blancos (tipo_habitacion_id, blanco_id, cantidad) VALUES (?, ?, ?)");

    foreach ($items as $item) {
      $blanco_id = intval($item['blanco_id']);
      $cantidad = intval($item['cantidad']); // Guardamos el valor tal cual (incluso si es 0)

      $stmtIns->execute([$tipo_habitacion_id, $blanco_id, $cantidad]);
    }

    $pdo->commit();
    echo json_encode(['success' => true, 'message' => 'Receta de blancos actualizada correctamente.']);
    exit;
  }
  
  echo json_encode(['success' => false, 'message' => 'Acción no válida.']);
} catch (Exception $e) {
  if (isset($pdo) && $pdo->inTransaction()) {
    $pdo->rollBack();
  }
  echo json_encode(['success' => false, 'message' => 'Error en servidor: ' . $e->getMessage()]);
}
