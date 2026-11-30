<?php
/*
 * Venergie · venergie.fr
 * Reçoit les demandes du test d'éligibilité, les envoie par e-mail et les garde dans un fichier.
 * Sur Hostinger, ce fichier fonctionne tel quel (PHP est inclus dans l'hébergement).
 */

const DESTINATAIRE = 'ecoreno844@gmail.com';   // adresse qui reçoit les demandes
const EXPEDITEUR   = 'contact@venergie.fr';    // à créer dans Hostinger (Emails) pour que les envois ne tombent pas en spam
const FICHIER      = __DIR__ . '/../venergie-demandes.csv'; // hors du dossier public

header('Content-Type: application/json; charset=utf-8');
$json = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function repondre($ok, $message = '') {
  global $json;
  if (!$json) { header('Location: ' . ($ok ? 'merci.html' : 'index.html#test')); exit; }
  echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); repondre(false, 'Méthode non autorisée.'); }
if (!empty($_POST['site_web'])) { repondre(true); } // robot : on ignore sans le dire

function champ($n) { return trim(strip_tags((string)($_POST[$n] ?? ''))); }

$d = [];
foreach (['profil','projet','statut','logement','chauffage','surface','anciennete','code_postal','personnes','revenus',
          'batiment','besoin','taille','societe','siret','code_postal_pro','nom','telephone','email','creneau','consentement',
          'hauteur','chauffage_pro'] as $n) {
  $d[$n] = mb_substr(champ($n), 0, 200);
}

if ($d['nom'] === '' || strlen(preg_replace('/\D/', '', $d['telephone'])) < 10 || !filter_var($d['email'], FILTER_VALIDATE_EMAIL)) {
  http_response_code(422); repondre(false, 'Merci de vérifier votre nom, votre téléphone et votre e-mail.');
}
if ($d['consentement'] !== 'oui') { http_response_code(422); repondre(false, 'Merci de cocher la case de consentement.'); }

/* Score : les meilleures demandes sont rappelées en premier */
$score = 0;
if ($d['profil'] === 'professionnel') {
  $score = 6 + (['Moins de 1 000 m²' => 1, '1 000 à 5 000 m²' => 3, 'Plus de 5 000 m²' => 4, 'Je ne sais pas' => 1][$d['taille']] ?? 0);
  // Déstratificateur : un bâtiment haut chauffé par air soufflé est le cas le plus favorable à la prime CEE
  if (in_array($d['besoin'], ['Déstratificateur', 'Les deux'], true)) {
    $score += ['5 à 8 m' => 2, 'Plus de 8 m' => 3, 'Moins de 5 m' => -2][$d['hauteur']] ?? 0;
    if ($d['chauffage_pro'] === 'Aérothermes ou air chaud soufflé') $score += 2;
    if ($d['chauffage_pro'] === 'Pas de chauffage') $score -= 3;
  }
  $score = max(1, $score);
} else {
  $score += ['Propriétaire occupant' => 4, 'Propriétaire bailleur' => 3, 'Locataire' => 0][$d['statut']] ?? 0;
  $score += ['Fioul' => 4, 'Gaz' => 3, 'Électrique' => 2, 'Bois' => 1, 'Autre' => 1][$d['chauffage']] ?? 0;
  $score += ['Moins de 90 m²' => 1, '90 à 150 m²' => 2, 'Plus de 150 m²' => 3][$d['surface']] ?? 0;
  if ($d['anciennete'] === 'Plus de 15 ans') $score += 1;
  if ($d['statut'] === 'Locataire') $score = 0;
}
$niveau = $score >= 9 ? 'PRIORITAIRE' : ($score >= 6 ? 'Intéressant' : ($score > 0 ? 'À qualifier' : 'Information (locataire)'));

/* Sauvegarde CSV */
$ligne = array_merge([date('Y-m-d H:i'), $niveau, $score], array_values($d));
$nouveau = !file_exists(FICHIER);
if ($f = @fopen(FICHIER, 'a')) {
  if ($nouveau) fputcsv($f, array_merge(['date', 'niveau', 'score'], array_keys($d)), ';');
  fputcsv($f, $ligne, ';');
  fclose($f);
}

/* E-mail à Venergie */
$libelles = ['profil'=>'Profil','projet'=>'Projet','statut'=>'Statut','logement'=>'Logement','chauffage'=>'Chauffage actuel',
  'surface'=>'Surface chauffée','anciennete'=>'Ancienneté','code_postal'=>'Code postal','personnes'=>'Personnes au foyer',
  'revenus'=>'Revenu fiscal','batiment'=>'Bâtiment','besoin'=>'Besoin','hauteur'=>'Hauteur sous plafond','chauffage_pro'=>'Chauffage bâtiment','taille'=>'Surface bâtiment','societe'=>'Structure',
  'siret'=>'SIRET','code_postal_pro'=>'Code postal bâtiment','nom'=>'Nom','telephone'=>'Téléphone','email'=>'E-mail','creneau'=>'Créneau de rappel'];
$corps = "Nouvelle demande sur venergie.fr\nNiveau : $niveau (score $score)\n\n";
foreach ($libelles as $k => $l) { if ($d[$k] !== '') $corps .= str_pad($l, 22) . ' : ' . $d[$k] . "\n"; }
$cp = $d['code_postal'] ?: $d['code_postal_pro'];
$sujet = "[$niveau] Demande " . ($d['profil'] === 'professionnel' ? 'PRO' . ($d['besoin'] ? " ({$d['besoin']})" : '') : 'particulier') . " - {$d['nom']} - $cp";
$entetes = "From: Venergie <" . EXPEDITEUR . ">\r\nReply-To: {$d['email']}\r\nContent-Type: text/plain; charset=UTF-8";
@mail(DESTINATAIRE, '=?UTF-8?B?' . base64_encode($sujet) . '?=', $corps, $entetes);

/* E-mail de confirmation au visiteur */
$conf = "Bonjour {$d['nom']},\n\nMerci pour votre demande sur venergie.fr. Un conseiller Venergie vous rappelle"
      . ($d['creneau'] && $d['creneau'] !== 'Peu importe' ? " ({$d['creneau']})" : '')
      . ($d['profil'] === 'professionnel'
          ? " pour faire le point sur votre bâtiment et votre projet.\n\nPour gagner du temps, préparez si possible une facture d'énergie récente et la surface du bâtiment."
          : " pour faire le point sur votre projet et vos aides.\n\nPour gagner du temps, préparez votre dernier avis d'impôt et une facture de chauffage.")
      . "\n\nL'équipe Venergie\nhttps://venergie.fr";
@mail($d['email'], '=?UTF-8?B?' . base64_encode('Votre demande Venergie est bien reçue') . '?=', $conf,
      "From: Venergie <" . EXPEDITEUR . ">\r\nReply-To: " . DESTINATAIRE . "\r\nContent-Type: text/plain; charset=UTF-8");

repondre(true);
