<?php
/*
 * Aislatico · aislatico.es
 * Recibe las solicitudes del formulario, las envía por e-mail y las guarda en un fichero CSV.
 * En Hostinger funciona tal cual (PHP incluido en el alojamiento).
 */

const DESTINATARIO = 'ecoreno844@gmail.com';   // dirección que recibe las solicitudes
const REMITENTE    = 'contacto@aislatico.es';  // crear en Hostinger (Emails) para evitar el spam
const FICHERO      = __DIR__ . '/../aislatico-solicitudes.csv'; // fuera de la carpeta pública

header('Content-Type: application/json; charset=utf-8');
$json = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function responder($ok, $mensaje = '') {
  global $json;
  if (!$json) { header('Location: ' . ($ok ? 'gracias.html' : 'index.html#test')); exit; }
  echo json_encode(['ok' => $ok, 'message' => $mensaje], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); responder(false, 'Método no permitido.'); }
if (!empty($_POST['sitio_web'])) { responder(true); } // robot

function campo($n) { return trim(strip_tags((string)($_POST[$n] ?? ''))); }

$d = [];
foreach (['nombre','apellidos','movil','direccion','codigo_postal','municipio','referencia_catastral','consentimiento'] as $n) {
  $d[$n] = mb_substr(campo($n), 0, 200);
}
$movil = preg_replace('/[\s.\-]/', '', $d['movil']);
$d['referencia_catastral'] = strtoupper(preg_replace('/[\s.\-]/', '', $d['referencia_catastral']));

if ($d['nombre'] === '' || $d['apellidos'] === '' || !preg_match('/^(\+34|0034)?[67]\d{8}$/', $movil)) {
  http_response_code(422); responder(false, 'Revisa tu nombre, tus apellidos y tu móvil.');
}
if ($d['direccion'] === '' || $d['municipio'] === '' || !preg_match('/^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/', $d['codigo_postal'])) {
  http_response_code(422); responder(false, 'Revisa la dirección y el código postal.');
}
if (!preg_match('/^[0-9A-Z]{20}$/', $d['referencia_catastral'])) {
  http_response_code(422); responder(false, 'La referencia catastral debe tener 20 letras y números.');
}
if ($d['consentimiento'] !== 'si') { http_response_code(422); responder(false, 'Marca la casilla de consentimiento.'); }

/* Copia en CSV */
$nuevo = !file_exists(FICHERO);
if ($f = @fopen(FICHERO, 'a')) {
  if ($nuevo) fputcsv($f, array_merge(['fecha'], array_keys($d)), ';');
  fputcsv($f, array_merge([date('Y-m-d H:i')], array_values($d)), ';');
  fclose($f);
}

/* E-mail a la empresa */
$etiquetas = ['nombre'=>'Nombre','apellidos'=>'Apellidos','movil'=>'Móvil','direccion'=>'Dirección',
  'codigo_postal'=>'Código postal','municipio'=>'Municipio','referencia_catastral'=>'Ref. catastral'];
$cuerpo = "Nueva solicitud en aislatico.es (aislamiento de desván)\n\n";
foreach ($etiquetas as $k => $l) { $cuerpo .= str_pad($l, 16) . ' : ' . $d[$k] . "\n"; }
$cuerpo .= "\nCatastro : https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?rc1="
         . substr($d['referencia_catastral'], 0, 7) . '&rc2=' . substr($d['referencia_catastral'], 7, 7) . "\n";
$asunto = "Solicitud desván - {$d['nombre']} {$d['apellidos']} - {$d['codigo_postal']} {$d['municipio']}";
$cabeceras = "From: Aislatico <" . REMITENTE . ">\r\nContent-Type: text/plain; charset=UTF-8";
@mail(DESTINATARIO, '=?UTF-8?B?' . base64_encode($asunto) . '?=', $cuerpo, $cabeceras);

responder(true);
