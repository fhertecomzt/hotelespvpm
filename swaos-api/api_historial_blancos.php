<?php
// api_historial_blancos.php
ini_set('display_errors', 0);
error_reporting(0);

require_once 'auth.php';
require_once 'db.php';
header('Content-Type: application/json; charset=utf-8');
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");


try {
  $zona_id = isset($_GET['zona_id']) ? intval($_GET['zona_id']) : 0;
  $fecha_inicio = $_GET['fecha_inicio'] ?? '';
  $fecha_fin = $_GET['fecha_fin'] ?? '';

  // 1. HISTORIAL DE RESURTIDOS (lavanderia_surtidos + lavanderia_surtido_detalles)
  $sqlSurtidos = "
        SELECT 
            ls.id AS surtido_id,
            ls.fecha_surtido,
            ls.observaciones,
            ls.zona_id,
            COALESCE(z.nombre, CONCAT('Zona #', ls.zona_id)) AS zona_nombre,
            ls.usuario_id,
            COALESCE(NULLIF(TRIM(CONCAT_WS(' ', u.nombre, u.primer_apellido)), ''), 'Sistema') AS usuario_nombre,
            lsd.blanco_id,
            COALESCE(bc.nombre, CONCAT('Artículo #', lsd.blanco_id)) AS blanco_nombre,
            lsd.cantidad_entregada AS cantidad
        FROM lavanderia_surtidos ls
        LEFT JOIN lavanderia_surtido_detalles lsd ON lsd.surtido_id = ls.id
        LEFT JOIN zonas z ON z.id = ls.zona_id
        LEFT JOIN blancos_catalogo bc ON bc.id = lsd.blanco_id
        LEFT JOIN usuarios u ON u.id = ls.usuario_id
        WHERE 1=1
    ";
  $paramsSurtidos = [];

  if ($zona_id > 0) {
    $sqlSurtidos .= " AND ls.zona_id = ?";
    $paramsSurtidos[] = $zona_id;
  }
  if ($fecha_inicio !== '') {
    $sqlSurtidos .= " AND DATE(ls.fecha_surtido) >= ?";
    $paramsSurtidos[] = $fecha_inicio;
  }
  if ($fecha_fin !== '') {
    $sqlSurtidos .= " AND DATE(ls.fecha_surtido) <= ?";
    $paramsSurtidos[] = $fecha_fin;
  }

  $sqlSurtidos .= " ORDER BY ls.fecha_surtido DESC, ls.id DESC LIMIT 150";
  $stmtSurtidos = $pdo->prepare($sqlSurtidos);
  $stmtSurtidos->execute($paramsSurtidos);
  $resurtidos = $stmtSurtidos->fetchAll(PDO::FETCH_ASSOC);

  // 2. CONSUMOS / DESCUENTOS
  // Intentamos consultar primero si existe una tabla específica de movimientos/consumos de blancos;
  // si no existe, devolvemos un arreglo vacío sin romper el endpoint.
  $consumos = [];
  $tablasCandidatas = [
    'blancos_movimientos',
    'movimientos_blancos',
    'zona_blancos_movimientos',
    'bitacora_blancos'
  ];

  foreach ($tablasCandidatas as $tabla) {
    $check = $pdo->query("SHOW TABLES LIKE " . $pdo->quote($tabla));
    if ($check && $check->rowCount() > 0) {
      $colsStmt = $pdo->query("SHOW COLUMNS FROM `$tabla`");
      $cols = $colsStmt->fetchAll(PDO::FETCH_COLUMN);

      $colCantidad = in_array('cantidad', $cols) ? 'm.cantidad' : (in_array('descuento', $cols) ? 'm.descuento' : null);
      $colZona = in_array('zona_id', $cols) ? 'm.zona_id' : null;
      $colBlanco = in_array('blanco_id', $cols) ? 'm.blanco_id' : null;
      $colFecha = in_array('fecha', $cols) ? 'm.fecha' : (in_array('created_at', $cols) ? 'm.created_at' : null);

      if ($colCantidad && $colZona && $colBlanco) {
        $selectFecha = $colFecha ? "$colFecha AS fecha" : "NOW() AS fecha";
        $sqlConsumo = "
                    SELECT 
                        m.id,
                        $selectFecha,
                        $colZona AS zona_id,
                        COALESCE(z.nombre, CONCAT('Zona #', $colZona)) AS zona_nombre,
                        $colBlanco AS blanco_id,
                        COALESCE(bc.nombre, CONCAT('Artículo #', $colBlanco)) AS blanco_nombre,
                        $colCantidad AS cantidad
                    FROM `$tabla` m
                    LEFT JOIN zonas z ON z.id = $colZona
                    LEFT JOIN blancos_catalogo bc ON bc.id = $colBlanco
                    WHERE 1=1
                ";
        $paramsConsumo = [];
        if ($zona_id > 0) {
          $sqlConsumo .= " AND $colZona = ?";
          $paramsConsumo[] = $zona_id;
        }
        if ($colFecha && $fecha_inicio !== '') {
          $sqlConsumo .= " AND DATE($colFecha) >= ?";
          $paramsConsumo[] = $fecha_inicio;
        }
        if ($colFecha && $fecha_fin !== '') {
          $sqlConsumo .= " AND DATE($colFecha) <= ?";
          $paramsConsumo[] = $fecha_fin;
        }
        $sqlConsumo .= " ORDER BY m.id DESC LIMIT 150";
        $stmtConsumo = $pdo->prepare($sqlConsumo);
        $stmtConsumo->execute($paramsConsumo);
        $consumos = $stmtConsumo->fetchAll(PDO::FETCH_ASSOC);
      }
      break;
    }
  }

  // Resumen rápido de totales surtidos en los resultados actuales
  $totalPiezasSurtidas = 0;
  foreach ($resurtidos as $r) {
    $totalPiezasSurtidas += intval($r['cantidad'] ?? 0);
  }

  $totalPiezasConsumidas = 0;
  foreach ($consumos as $c) {
    $totalPiezasConsumidas += abs(intval($c['cantidad'] ?? 0));
  }

  echo json_encode([
    'success' => true,
    'resurtidos' => $resurtidos,
    'consumos' => $consumos,
    'resumen' => [
      'total_surtidos_registros' => count($resurtidos),
      'total_piezas_surtidas' => $totalPiezasSurtidas,
      'total_consumos_registros' => count($consumos),
      'total_piezas_consumidas' => $totalPiezasConsumidas
    ]
  ]);
} catch (Exception $e) {
  echo json_encode([
    'success' => false,
    'message' => 'Error al obtener historial: ' . $e->getMessage()
  ]);
}
