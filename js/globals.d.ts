// Déclarations pour TypeScript seulement (aucun code produit) : API du navigateur absentes des types fournis,
// et propriétés que l'app ajoute elle-même aux objets du DOM.
interface Window {
  google?: any;               // bouton « Continuer avec Google » (chargé à la demande, js/friends.ts)
  webkitAudioContext?: any;   // anciens Safari
}
interface Element {
  __fx?: any;                 // effet 3D attaché à un canvas (js/fx.ts)
}
interface NotificationOptions {
  renotify?: boolean;
  vibrate?: number[];
}
declare const BarcodeDetector: any;   // lecteur de code-barres (Chrome Android)
