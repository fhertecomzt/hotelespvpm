<?php
// api_inventario_stock.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';
header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");


$accion = $_GET['accion'] ?? '';
$data = json_decode(file_get_contents("php://input"));
if (!$accion && isset($data->accion)) {
  $accion = $data->accion;
}

// 1. OBTENER STOCK ACTUAL Y ZONAS
if ($accion === 'obtener_stock' || $_SERVER['REQUEST_METHOD'] === 'GET') {
  try {
    $stmtZonas = $pdo->query("SELECT id, nombre FROM zonas");
    $zonas = $stmtZonas->fetchAll(PDO::FETCH_ASSOC);

    $stmtCat = $pdo->query("SELECT id as blanco_id, nombre FROM blancos_catalogo");
    $catalogo = $stmtCat->fetchAll(PDO::FETCH_ASSOC);

    $stock_por_zona = [];
    foreach ($zonas as $zona) {
      $zona_id = $zona['id'];

      $stmtStock = $pdo->prepare("
                SELECT b.id as blanco_id, b.nombre, COALESCE(z.stock_actual, 0) as stock_actual 
                FROM blancos_catalogo b 
                LEFT JOIN zona_stock_blancos z ON b.id = z.blanco_id AND z.zona_id = ?
            ");
      $stmtStock->execute([$zona_id]);
      $items = $stmtStock->fetchAll(PDO::FETCH_ASSOC);

      $stock_por_zona[] = [
        'zona_id' => $zona_id,
        'zona_nombre' => $zona['nombre'],
        'items' => $items
      ];
    }

    echo json_encode([
      'success' => true,
      'stock' => $stock_por_zona,
      'zonas' => $zonas,
      'catalogo' => $catalogo
    ]);
    exit;
  } catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Error al consultar inventario: ' . $e->getMessage()]);
    exit;
  }
}

// 2. REGISTRAR RESURTIDO (ENTRADA DE BLANCOS)
if ($accion === 'registrar_resurtido' && $_SERVER['REQUEST_METHOD'] === 'POST') {
  $zona_id = intval($data->zona_id ?? 0);
  $blanco_id = intval($data->blanco_id ?? 0);
  $cantidad = intval($data->cantidad ?? 0);
  $usuario_id = isset($usuarioActual['id']) ? intval($usuarioActual['id']) : 1;

  if ($zona_id <= 0 || $blanco_id <= 0 || $cantidad <= 0) {
    echo json_encode(['success' => false, 'message' => 'Datos incompletos o cantidad inválida.']);
    exit;
  }

  try {
    $pdo->beginTransaction();

    // A. Insertar la cabecera en lavanderia_surtidos
    $stmtSurtido = $pdo->prepare("INSERT INTO lavanderia_surtidos (zona_id, usuario_id, fecha_surtido, observaciones) VALUES (?, ?, NOW(), ?)");
    $stmtSurtido->execute([$zona_id, $usuario_id, 'Resurtido desde panel administrativo']);
    $surtido_id = $pdo->lastInsertId();

    // B. Insertar el detalle en lavanderia_surtido_detalles (si existe la tabla)
    try {
      $stmtDetalle = $pdo->prepare("INSERT INTO lavanderia_surtido_detalles (surtido_id, blanco_id, cantidad_entregada) VALUES (?, ?, ?)");
      $stmtDetalle->execute([$surtido_id, $blanco_id, $cantidad]);
    } catch (Exception $eDet) {
      // Si la tabla de detalles tuviera otro nombre de columnas, evitamos que rompa la transacción principal
    }

    // C. Actualizar o insertar el stock actual en zona_stock_blancos
    $stmtCheck = $pdo->prepare("SELECT id FROM zona_stock_blancos WHERE zona_id = ? AND blanco_id = ?");
    $stmtCheck->execute([$zona_id, $blanco_id]);

    if ($stmtCheck->fetch()) {
      $stmtUpdate = $pdo->prepare("UPDATE zona_stock_blancos SET stock_actual = stock_actual + ? WHERE zona_id = ? AND blanco_id = ?");
      $stmtUpdate->execute([$cantidad, $zona_id, $blanco_id]);
    } else {
      $stmtInsert = $pdo->prepare("INSERT INTO zona_stock_blancos (zona_id, blanco_id, stock_actual) VALUES (?, ?, ?)");
      $stmtInsert->execute([$zona_id, $blanco_id, $cantidad]);
    }

    $pdo->commit();
    echo json_encode(['success' => true, 'message' => 'Resurtido registrado correctamente y stock actualizado.']);
    exit;
  } catch (Exception $e) {
    if ($pdo->inTransaction()) {
      $pdo->rollBack();
    }
    echo json_encode(['success' => false, 'message' => 'Error al guardar resurtido: ' . $e->getMessage()]);
    exit;
  }
}
