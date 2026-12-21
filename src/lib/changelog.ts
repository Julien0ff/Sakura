/**
 * Release notes shown once per release (newest first). To publish one: add an entry at the top.
 * `beta: true` on a release or on a single line marks it as a beta feature (badge + icon).
 */
export interface ChangelogLine {
  text: string;
  beta?: boolean;
}

export interface ChangelogEntry {
  /** Unique, sortable id (date-based). The popup reappears whenever the newest id changes. */
  id: string;
  date: string;
  title: string;
  /** Header art (public path or URL). */
  banner: string;
  beta?: boolean;
  features: ChangelogLine[];
  fixes: ChangelogLine[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2026-12-22',
    date: '22 décembre 2026',
    title: 'Votre Top sur votre profil',
    banner: '/banner-news.png',
    features: [
      { text: 'Favoris : ajoutez autant d’animes que vous voulez, il n’y a plus de limite.' },
      { text: 'Top : classez vos favoris dans un Top 3, 5, 10, 50 ou 100. Les trois premiers montent sur le podium de votre profil.' },
      { text: 'Profil : « Tout voir » ouvre la liste complète de chaque catégorie (Terminés, En cours, Mieux notés…).' },
      { text: 'Découvrir : les animes se chargent au fur et à mesure que vous descendez.' },
      { text: 'Replay : il reste ouvert jusqu’au 1er janvier inclus, avec un rappel avant la fin.' },
    ],
    fixes: [
      { text: 'Profil : les listes ne s’arrêtent plus aux 20 premiers animes.' },
      { text: 'TV Samsung : le site s’affiche correctement sur les modèles plus anciens.' },
    ],
  },
  {
    id: '2026-12-19',
    date: '19 décembre 2026',
    title: 'Vos statistiques et votre replay',
    banner: '/banner-news.png',
    features: [
      { text: 'Statistiques : votre temps de visionnage par jour ou par mois, vos animes les plus regardés, votre record et votre plus longue série de jours (menu du compte ou Historique).' },
      { text: 'Replay : votre année d’animes en quelques écrans, avec une image à partager. Il sort chaque année le 20 décembre.' },
      { text: 'Android TV : un APK 5 fois plus léger, fait pour la TV (page Application).' },
    ],
    fixes: [
      { text: 'Android TV : « Application non installée » sur les TV qui ont peu de place libre. Prenez l’APK pour TV et gardez environ 1 Go libre.' },
    ],
  },
  {
    id: '2026-12-11',
    date: '11 décembre 2026',
    title: 'SAKURA arrive sur la TV',
    banner: '/banner-news.png',
    features: [
      { text: 'Android TV : l’app SAKURA s’installe sur la TV (même APK que sur téléphone) et apparaît dans ses applications.' },
      { text: 'Mode TV : tout se pilote à la télécommande, avec de grandes cartes animées, un clavier à l’écran pour la recherche et un lecteur toujours en plein écran. Il s’active tout seul sur les TV (Paramètres › Affichage).' },
      { text: 'Connexion par QR code sur la TV : scannez-le avec votre téléphone, rien à taper avec la télécommande. Le statut Discord se relie de la même façon dans l’app Android TV.' },
      { text: 'Le fond prend les couleurs de l’affiche de l’anime survolé.' },
      { text: '« Dessins animés » devient « Séries animées », avec Arcane.' },
    ],
    fixes: [
      { text: 'Le site n’est plus pris pour l’application dans certains navigateurs.' },
    ],
  },
  {
    id: '2026-11-26',
    date: '26 novembre 2026',
    title: 'Choix du lecteur et rangées plus pratiques',
    banner: '/banner-news.png',
    features: [
      { text: 'Choix du lecteur dans un menu déroulant sur mobile : le titre de l’épisode n’est plus caché.' },
      { text: 'Flèches pour faire défiler les rangées de l’accueil à la souris sur PC.' },
    ],
    fixes: [
      { text: 'La carte « Épisode suivant » s’affiche de nouveau en fin d’épisode avec le lecteur sans pub.' },
    ],
  },
  {
    id: '2026-11-25',
    date: '25 novembre 2026',
    title: 'Lecteur sans pubs et notifications plus fiables',
    banner: '/banner-news.png',
    features: [
      { text: 'Lecteur sans publicité : le lecteur principal d’Anime-Sama est désormais lu directement dans le lecteur SAKURA, sans fenêtres ni redirections publicitaires (animes et dessins animés).' },
      { text: 'Notifications « Auto » : chaque anime est suivi dans la langue où vous le regardez, et dans les deux langues s’il n’est pas encore commencé.' },
    ],
    fixes: [
      { text: 'Beaucoup moins de notifications manquées sur l’app mobile et l’app PC.' },
      { text: 'Fin de l’écran de lancement plus fluide : la barre de navigation ne saute plus.' },
      { text: 'Arcane est rangé avec les animes, et non plus avec les dessins animés.' },
      { text: '« Reprendre » relance l’épisode dans la langue où vous le regardiez (VF ou VOSTFR).' },
    ],
  },
  {
    id: '2026-11-20',
    date: '20 novembre 2026',
    title: 'Écran de lancement, reprise de lecture et notifications revues',
    banner: '/banner-news.png',
    features: [
      { text: 'Nouvel écran de lancement animé : la fleur SAKURA éclot à l’ouverture du site et des apps, puis s’ouvre en douceur sur l’accueil.' },
      { text: 'Reprendre là où vous en étiez : à l’ouverture, SAKURA propose de reprendre le dernier épisode commencé, sur cet appareil ou sur un autre.' },
      { text: 'Calendrier : bouton « Prévenez-moi » sur chaque sortie pour être notifié d’un anime sans l’ajouter à votre liste.' },
      { text: 'Ne pas déranger : choisissez une plage horaire sans notification, les sorties arrivent à la fin de la plage.' },
      { text: 'Discord : chaque nouvel épisode est annoncé dès sa sortie, les nouveaux animes ont leur propre annonce et un récap de la semaine arrive le dimanche.' },
      { text: 'Mode léger dans Paramètres › Performances : sans flous ni effets au défilement pour les appareils qui rament.' },
      { text: 'Plein écran sur Android : l’heure et les notifications du téléphone se masquent pendant la vidéo.' },
      { text: 'Bouton retour flottant sur les fiches et couleur rose SAKURA par défaut dans la navigation.' },
    ],
    fixes: [
      { text: 'L’épisode ne se coupe plus d’un coup : le saut d’opening et l’épisode suivant ne se déclenchent plus au mauvais moment sur les lecteurs intégrés.' },
      { text: 'Notifications : icône SAKURA sur Android et sur PC, et sorties livrées à l’heure même téléphone en veille.' },
      { text: 'Statut Discord retiré quand l’app est fermée ou mise en arrière-plan.' },
      { text: 'Photo de profil Discord mise à jour automatiquement après un changement de photo.' },
      { text: 'Lecteurs de dessins animés : les fenêtres de publicité et les redirections sont bloquées.' },
      { text: 'Historique : bouton « Tout effacer » plus compact sur mobile.' },
    ],
  },
  {
    id: '2026-11-16',
    date: '16 novembre 2026',
    title: 'Sorties à venir, refonte plein écran mobile et lecteur de dessins animés',
    banner: '/banner-news.png',
    features: [
      { text: 'Sorties et saisons à venir : indication directe sous le titre et dans l’onglet Détails si une nouvelle saison ou un film est prévu (avec la date de sortie si disponible).' },
      { text: 'Bandes-annonces pour les dessins animés : intégration du lecteur YouTube officiel dans la section Détails de chaque dessin animé.' },
      { text: 'Saisons réelles pour les dessins animés : affichage uniquement des saisons sorties avec épisodes disponibles (ex. Hazbin Hotel limite désormais le sélecteur aux saisons 1 et 2).' },
      { text: 'Mode paysage et plein écran sur mobile : refonte complète des contrôles et prise en charge du plein écran natif avec rotation automatique à l’horizontale.' },
      { text: 'Ambiance lumineuse d’accueil : les dessins animés du carrousel adoptent désormais leur couleur dominante extraite au lieu du bleu par défaut.' },
    ],
    fixes: [
      { text: 'Lecteur de dessins animés restauré : adaptation complète aux nouvelles protections et au format de liens Anime-Sama (12/11/2026) avec bascule automatique VOSTFR si besoin.' },
      { text: 'Bouton plein écran mobile : compatibilité rétablie sur iPhone, Safari et Android avec gestion des encoches et de l’îlot dynamique (Dynamic Island).' },
      { text: 'Ergonomie en paysage : réduction de la taille des commandes, ruban défilant des sources et dégradé supérieur allégé pour maximiser la surface vidéo.' },
      { text: 'Stabilité des fiches et profils : correction des erreurs d’affichage sur les profils publics et sur les fiches d’animes lors du chargement des détails.' },
      { text: 'Panneau d’administration : fiabilisation de la connexion temps réel pour le suivi des utilisateurs en ligne sans conflit de synchronisation.' },
    ],
  },
  {
    id: '2026-11-11',
    date: '11 novembre 2026',
    title: 'Plein écran en paysage, bannières de dessins animés et webhooks Discord',
    banner: '/banner-news.png',
    features: [
      { text: 'Plein écran en paysage : tournez votre téléphone à l’horizontale pour basculer automatiquement la vidéo en plein écran sans coupure.' },
      { text: 'Nouveau bouton plein écran dans la barre du lecteur pour agrandir ou réduire la vidéo manuellement à tout moment.' },
      { text: 'Dessins animés en bannières : les grands classiques de l’animation rejoignent le carrousel de l’accueil et sont déblocables pour votre profil.' },
      { text: 'Fiches dessins animés : couleur d’ambiance dynamique extraite de l’affiche, harmonisée avec le reste du site.' },
      { text: 'Administration : suivi en direct des utilisateurs connectés (membres et invités), appareil utilisé et activité en temps réel (anime en cours, navigation).', beta: true },
      { text: 'Administration : intégration de webhooks Discord pour les nouveaux épisodes, animes, changelogs, liens utiles et règlement.', beta: true },
      { text: 'Saut automatique de l’intro Anime-Sama : démarrage direct après le jingle d’introduction pour gagner du temps.' },
      { text: 'Rejoindre la communauté : accès direct au serveur Discord officiel depuis la fenêtre de bienvenue et le menu de profil.' },
      { text: 'Notifications mobiles : test instantané disponible dans Paramètres › Application pour vérifier la réception sur votre téléphone.' },
    ],
    fixes: [
      { text: 'Conflit de plein écran résolu : bouton unifié sur le calque SAKURA pour préserver la barre supérieure, les notes et le compte à rebours d’enchaînement.' },
      { text: 'Notation rapide restaurée : réactivation du bouton et du popup de fin d’épisode pour noter vos épisodes à tout moment, qui ne s’affichaient plus suite au passage aux nouveaux lecteurs.' },
      { text: 'Saut d’opening et d’ending restauré : détection automatique et bouton de passage des génériques rétablis pour toutes les saisons et lecteurs intégrés.' },
      { text: 'Popup lecteur lent ajusté : ne s’affiche plus inutilement si le lecteur répond bien, et repositionné au niveau de la barre supérieure avec fermeture rapide.' },
      { text: 'Webhooks Discord : correction de la photo de profil (pfp) de SAKURA et simplification des liens officiels vers la page de téléchargement unique.' },
      { text: 'Sur iPhone et Android, la barre de navigation et le flou du bas s’effacent complètement dès l’ouverture du lecteur.' },
      { text: 'Fin des chargements infinis : si un flux vidéo direct ne démarre pas rapidement, le lecteur passe automatiquement au lecteur suivant.' },
      { text: 'Recherche de sources renforcée : meilleure reconnaissance des titres français (« Les Carnets de l’apothicaire »), des accents et bascule automatique VOSTFR / VF si une langue manque.' },
      { text: 'Optimisation de la résolution des bannières pour un affichage plus rapide sur mobile.' },
    ],
  },
  {
    id: '2026-11-08',
    date: '8 novembre 2026',
    title: 'SAKURA sur Android et iPhone',
    banner: '/banner-news.png',
    features: [
      { text: 'Applications Android et iPhone (via SideStore / AltStore) : à télécharger depuis la page Application.' },
      { text: 'Apps mobiles : notifications de sortie programmées, retours haptiques et mises à jour proposées automatiquement sur Android.' },
      { text: 'Statut Discord dans les apps mobiles : reliez votre compte dans Paramètres › Application.', beta: true },
      { text: 'Lecture dans l’app Android : notification avec commandes et image dans l’image en quittant l’app.', beta: true },
      { text: 'Dessins animés (Gumball, Phinéas et Ferb, Avatar…) : dans la recherche et dans Découvrir › Dessins animés, à regarder comme un anime.' },
      { text: 'Recherche plus tolérante : mots partiels et titres français (« attaque des titans »).' },
      { text: 'Le bouton retour d’une fiche ramène à votre recherche, avec ses résultats.' },
      { text: 'Films, OVA et spéciaux d’un anime à la suite de ses saisons (Saison 1, Saison 2, Film…).' },
      { text: 'Paramètres › Apparence sur téléphone : barre d’onglets avec ou sans les noms, avec aperçu.' },
      { text: 'Connexion Discord ou Google directement depuis le message de bienvenue.' },
    ],
    fixes: [
      { text: 'Les saisons d’un anime ne réapparaissent plus en double dans « Saisons & Relations », et la fiche d’une saison 2 s’ouvre sur la bonne saison.' },
      { text: 'Certains animes (L’Attaque des Titans…) affichaient les épisodes d’un spin-off.' },
      { text: 'Cartes d’épisodes de même hauteur, note alignée avec le titre.' },
      { text: 'Liquid Glass plus clair et plus fidèle, flou plus discret sous la barre d’état et la barre d’onglets.' },
      { text: 'Boutons flottants (profil, calendrier, retour) bien placés sous la barre d’état.' },
      { text: 'Titres des pages en rose, pied de page masqué dans les apps.' },
    ],
  },
  {
    id: '2026-11-07-glass',
    date: '7 novembre 2026',
    title: 'Liquid Glass et statut Discord',
    banner: '/banner-news.png',
    features: [
      { text: 'iPhone : option « Liquid Glass » dans Paramètres › Apparence, fidèle au matériau d’iOS 26.', beta: true },
      { text: 'SAKURA s’installe comme une app : Android « Installer l’application », iPhone « Sur l’écran d’accueil », en plein écran.' },
      { text: 'Lecture : titre de l’épisode, anime et jaquette dans les commandes du téléphone et l’écran verrouillé.' },
      { text: 'App PC : statut Discord avec barre de progression, et la page en cours quand vous ne regardez rien.' },
    ],
    fixes: [
      { text: 'Les effets de verre et de flou s’affichent enfin sur Chrome et Edge.' },
      { text: 'Les pages ne passent plus sous l’encoche en plein écran.' },
      { text: 'Bouton calendrier aligné sur mobile.' },
    ],
  },
  {
    id: '2026-11-07-app',
    date: '7 novembre 2026',
    title: 'L’application SAKURA',
    banner: '/banner-news.png',
    features: [
      { text: 'Application pour Windows et Linux : à télécharger depuis le menu de votre profil › Application.' },
      { text: 'Statut Discord « Regarde <anime> · Épisode 12 » pendant la lecture.' },
      { text: 'Notifications de sortie des animes « En cours » et « À voir » de votre liste, même fenêtre fermée.' },
      { text: 'Mises à jour automatiques, lancement au démarrage, icône dans la barre des tâches.' },
      { text: 'Versions mobiles (Android, iPhone) en préparation.', beta: true },
    ],
    fixes: [
      { text: 'Calendrier VF plus rapide (titres reliés côté serveur).' },
      { text: 'Le filtre choisi dans « Ma liste » reste visible sur mobile.' },
    ],
  },
  {
    id: '2026-11-07',
    date: '7 novembre 2026',
    title: 'Comptes, profils et calendrier VF',
    banner: '/banner-news.png',
    features: [
      { text: 'Connexion avec Discord ou Google : votre liste, votre historique et vos réglages vous suivent sur tous vos appareils.' },
      { text: 'Profil public ou privé à partager (sakura.thefoxy.me/pseudo), avec bannière et blocs au choix.' },
      { text: 'Suivi façon Trakt : statut par anime (en cours, terminé, en pause…), note sur 10 et note par épisode.' },
      { text: 'Bannières à débloquer en terminant un anime, et trophées pour les plus célèbres.', beta: true },
      { text: 'Calendrier : sorties VF en plus de la VOSTFR, avec un filtre Tout / VOSTFR / VF.' },
      { text: 'Réglage « Affichage des épisodes » : cartes, liste ou automatique.' },
      { text: 'Nouvelles icônes (Papicons) et animations d’ouverture / fermeture des fenêtres.' },
    ],
    fixes: [
      { text: 'Le trait qui clignotait en bas de la bannière sur mobile.' },
      { text: 'Le carrousel de l’accueil ne se fige plus au passage de la souris.' },
      { text: 'Les rangées de l’accueil vont jusqu’au bord de l’écran.' },
      { text: 'Le bouton de compte ne masque plus les titres sur mobile.' },
      { text: 'Mise en page du profil et de la liste d’épisodes sur grand écran.' },
    ],
  },
];

export const LATEST_CHANGELOG = CHANGELOG[0];
export const CHANGELOG_SEEN_KEY = 'sakura-changelog-seen';
/** Mobile apps: version whose update was already announced. */
export const CHANGELOG_APP_VERSION_KEY = 'sakura-changelog-app-version';

/**
 * Show « Quoi de neuf » ? New notes since the last visit, or (mobile apps) a new app version since
 * the last launch. Never to first-time visitors: the welcome popup presents everything.
 */
export function changelogDue(s: {
  welcomed: boolean;
  seenId: string | null;
  latestId: string;
  app?: { version: string; seen: string | null };
}): boolean {
  if (!s.welcomed) return false;
  return s.seenId !== s.latestId || (!!s.app && s.app.seen !== s.app.version);
}
