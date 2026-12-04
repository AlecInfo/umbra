// ─── Translations ────────────────────────────────────────────────────────────
// Composable Nuxt auto-importé : gère la langue (SSR-safe via useState +
// useCookie) et expose t() pour les templates.
// ─────────────────────────────────────────────────────────────────────────────

export type Lang = 'fr' | 'en'

const TR: Record<Lang, Record<string, string>> = {
  fr: {
    banner_text: 'UMBRA est disponible en bêta publique', banner_cta: 'Installer UMBRA →',

    nav_why: 'Pourquoi UMBRA', nav_faq: 'FAQ', nav_how: 'Comment ça marche',
    nav_opensource: 'Open-source', nav_pricing: 'Tarifs', nav_docs: 'Docs', nav_cta: 'Installer UMBRA →',

    term_hosts: 'Pi, VPS, NAS', pill_4_soon: 'App desktop',
    trust_fix: 'Avec UMBRA, le serveur qui coordonne ton réseau est le tien. Tes appareils se parlent directement, en WireGuard, et personne d\'autre n\'a la liste.',
    hero_eyebrow: 'Bêta publique · Auto-hébergé · Gratuit',
    hero_t1: 'Tes machines.', hero_t2: 'Un seul réseau.', hero_t3: 'Zéro intermédiaire.',
    hero_sub: 'UMBRA relie ton Pi, ton VPS et ton NAS en un réseau privé WireGuard, piloté depuis ton propre serveur. Tu accèdes à ton homelab de partout, sans ouvrir un seul port.',
    hero_cta: 'Installer UMBRA →', hero_docs: 'Lire la doc',
    hero_note: 'Gratuit · Open-source, Apache 2.0 · Un Raspberry Pi suffit',

    prob_eyebrow: 'Le problème',
    prob_t1: 'Accéder à ton homelab ne devrait dépendre de personne.', prob_t2: 'Aujourd\'hui, c\'est rarement le cas.',
    prob_1t: 'Ouvrir des ports, c\'est s\'exposer.', prob_1d: 'Chaque service publié sur internet est scanné en permanence. Un oubli de mise à jour suffit.',
    prob_2t: 'Les réseaux maillés en ligne gardent la main.', prob_2d: 'Leur serveur de coordination connaît tous tes appareils et décide qui rejoint ton réseau. S\'il change ses règles, tu suis.',
    prob_3t: 'Les VPN commerciaux ne vont pas chez toi.', prob_3d: 'Ils te font sortir sur internet par leurs serveurs. Ils ne t\'emmènent ni vers ton NAS, ni vers ton Pi.',
    prob_transition: 'Il existe une autre façon de faire.',

    term_eyebrow: 'En ligne de commande', term_title: 'Conçu pour les devs.',
    term_sub: 'Une commande pour connecter une machine : le dashboard te la donne, prête à coller. L\'agent s\'installe, s\'enregistre et démarre.',

    pill_eyebrow: 'Fonctionnalités', pill_title: 'Tout ce qu\'il faut pour ton réseau, rien qui sorte de chez toi.',
    pill_1t: 'Nœud de sortie en un clic', pill_1d: 'Fais sortir ton trafic par ton Pi ou ton VPS, depuis le café comme depuis l\'étranger. Tu changes de sortie depuis le dashboard.',
    pill_1_tag1: 'Exit node',
    pill_2t: 'WireGuard natif', pill_2d: 'Un protocole moderne, simple et audité, intégré au noyau Linux.',
    pill_2_tag1: 'Natif noyau',
    pill_3t: '100% open-source', pill_3d: 'Dashboard, API et agent : tout le code est sur GitHub sous licence Apache 2.0. Lis-le, signale un bug, propose une PR.',
    pill_3_tag2: 'Agent signé',
    pill_4t: 'Un vrai dashboard', pill_4d: 'Tes nœuds, leur état, leur trafic et leur position sur une carte, avec des alertes quand l\'un d\'eux décroche. L\'app desktop te connecte en un clic.',

    pill_5t: 'Partage et équipes',
    pill_5d: 'Invite ta famille ou ton équipe, partage un nœud précis, en lecture, en connexion ou en administration. Chaque droit est explicite.',
    pill_5_tag1: 'Rôles',
    pill_5_tag2: 'Partage par nœud',
    ss_alt: 'Le dashboard UMBRA : carte des nœuds, état, latence et charge de chaque machine.',
    ss_caption: 'Le vrai dashboard, sur des données de démo.',

    how_note_label: 'Note',
    how_step3_status: 'connecté',
    how_eyebrow: 'Comment ça fonctionne', how_title: 'Zéro configuration manuelle.',
    how_sub: 'Pas d\'échange de clés. Pas de fichier de config. Un copier-coller suffit pour tout mettre en place.',
    how_1t: 'Installe UMBRA sur ton serveur', how_1d: 'Clone le repo sur ton Pi, ton VPS ou ton NAS, renseigne ton domaine dans .env et lance deploy.sh. Headscale, l\'API et le dashboard démarrent en conteneurs.',
    how_2t: 'Ajoute un nœud en une commande', how_2d: 'Dans le dashboard, donne un nom à ton nœud. UMBRA génère une commande : colle-la dans le terminal de la machine. L\'agent s\'installe, WireGuard et l\'authentification se configurent seuls.',
    how_3t: 'Connecte-toi depuis n\'importe où', how_3d: 'Sur ton ordinateur, l\'app UMBRA te connecte en un clic. Sur ton téléphone Android, le client Tailscale officiel suffit, pointé vers ton serveur. Ton trafic ne passe que par tes machines.',
    how_note: 'UMBRA ne fournit aucun serveur. Tu apportes ton infrastructure, UMBRA s\'occupe du reste.',

    os_eyebrow: 'Transparence', os_title: 'Le code est public.',
    os_desc: 'Dashboard, API et agent Go sont sur GitHub sous licence Apache 2.0, et les binaires de l\'agent sont signés. Lis chaque commit, signale un bug, propose une PR.',
    os_btn: 'Voir le code sur GitHub →',
    os_devices: 'Tes appareils', os_servers: 'Tes serveurs',
    os_encrypted: 'chiffré E2E', os_via_infra: 'via ton infra',
    os_notp_txt: 'Zéro tiers de confiance : tes données ne transitent que par tes serveurs.',
    os_trust: 'Pas besoin de nous faire confiance.', os_code: 'Lis le code.',

    pr_eyebrow: 'Tarifs', pr_title: 'Gratuit, et open-source.',
    pr_sub: 'Pas d\'abonnement, pas de carte bancaire. Le code est sous licence Apache 2.0 : la version que tu installes chez toi t\'appartient, quoi qu\'il arrive ensuite.',

    faq_eyebrow: 'Questions',
    faq_title: 'Avant de te lancer.',
    faq_q1: 'Pourquoi pas Tailscale ?',
    faq_a1: 'Tailscale est excellent, mais son serveur de coordination est le leur : il connaît tes appareils et fixe les règles. UMBRA fait tourner ce serveur chez toi (Headscale), et tu gardes les clients Tailscale officiels sur tes appareils.',
    faq_q2: 'Et Headscale tout seul ?',
    faq_a2: 'Headscale fait le travail, mais en ligne de commande, sans interface. UMBRA ajoute le dashboard, l\'agent qui installe un nœud en une commande, les métriques, les alertes, les nœuds de sortie et le partage.',
    faq_q3: 'De quoi j\'ai besoin ?',
    faq_a3: 'Une machine Linux avec Docker pour le serveur (un Raspberry Pi suffit), un nom de domaine géré chez Cloudflare (l\'offre gratuite suffit), et deux ports ouverts : 443/tcp et 3478/udp. Les nœuds tournent sur Linux en amd64, arm64 ou armv7.',
    faq_q4: 'Que se passe-t-il si mon serveur tombe ?',
    faq_a4: 'Les connexions déjà établies continuent : le trafic passe directement d\'une machine à l\'autre. Tu ne peux simplement plus ajouter d\'appareil tant qu\'il n\'est pas revenu. Seule exception : si ce serveur est aussi ton nœud de sortie.',
    faq_q5: 'C\'est vraiment gratuit ?',
    faq_a5: 'Oui, aujourd\'hui tout est gratuit. Et comme le code est sous licence Apache 2.0, la version que tu installes chez toi reste à toi et reste libre, même si une offre payante voyait le jour plus tard.',
    faq_q6: 'Pourquoi « bêta » ?',
    faq_a6: 'UMBRA marche et sert au quotidien, mais il reste des aspérités : l\'app desktop n\'est pas encore signée, et il n\'y a pas d\'app mobile native. Si quelque chose coince, signale-le sur GitHub.',
    use_eyebrow: 'Cas d\'usage', use_title: 'Pour qui ?',
    use_1_label: 'Homelab', use_1_name: 'Ton homelab, partout',
    use_1_quote: 'Jellyfin, Home Assistant, ton NAS : tout reste joignable depuis ton laptop ou ton téléphone, sans rien exposer sur internet.',
    use_2_label: 'Équipe technique', use_2_name: 'L\'équipe distribuée',
    use_2_quote: 'Un nœud par site, un dashboard pour tout voir. Chacun ses droits, sur le même réseau privé.',
    use_3_label: 'Vie privée', use_3_name: 'Ton propre nœud de sortie',
    use_3_quote: 'En déplacement, ton trafic ressort par chez toi. Le Wi-Fi de l\'hôtel ne voit qu\'un tunnel chiffré.',

    cta_t1: 'Ton réseau,', cta_t2: 'sur ton serveur.',
    cta_sub: 'Une vingtaine de minutes pour installer UMBRA. La doc te guide pas à pas, du serveur jusqu\'à ton premier appareil connecté.',
    cta_btn: 'Lire le guide d\'installation →',
    cta_note: 'Gratuit · Open-source · Aucun compte chez nous',

    docs_title: 'Documentation', docs_on_page: 'Sur cette page', docs_prev: 'Précédent', docs_next: 'Suivant',
    docs_edit: 'Modifier cette page sur GitHub',
    docs_description: 'Installer et utiliser UMBRA : le serveur, les nœuds, la connexion de tes appareils, le partage et l\'administration.',

    footer_sub: 'Réseau privé auto-hébergé, construit sur WireGuard et Headscale. Gratuit et open-source.',
    footer_col1: 'Produit', footer_col2: 'Développeurs', footer_col3: 'Société',
    footer_docs: 'Documentation', footer_api: 'Référence API', footer_agent: 'Agent', footer_changelog: 'Changelog',
    footer_about: 'À propos', footer_contact: 'Contact', footer_privacy: 'Vie privée', footer_terms: 'Conditions',
    footer_copy: '© 2025-2026 UMBRA · Open-source · Politique de confidentialité',

    about_title: 'À propos d\'UMBRA',
    about_intro: 'UMBRA est né d\'une frustration simple : pourquoi confier son trafic réseau à des entreprises quand on peut le gérer soi-même ?',
    about_origin_title: 'L\'origine',
    about_origin: 'En tant qu\'étudiant en informatique, je voulais pouvoir déployer mes propres nœuds VPN là où je le souhaitais — chez moi, sur un VPS, chez des proches — avec une vraie garantie de vie privée. Les solutions existantes comme Tailscale ou Headscale sont solides techniquement, mais il leur manque une interface intuitive et des fonctionnalités que j\'attendais au quotidien.',
    about_what_title: 'Ce qu\'UMBRA apporte',
    about_what: 'UMBRA combine le meilleur de WireGuard et Headscale avec un dashboard web pensé pour être réellement agréable à utiliser. Monitoring en temps réel, gestion des nœuds, alertes, et une expérience utilisateur soignée — tout ce qui manquait aux outils existants.',
    about_why_title: 'Pourquoi auto-hébergé ?',
    about_why: 'Avec un VPN commercial, tu fais confiance à un tiers pour tout ton trafic. UMBRA inverse le modèle : tes données ne transitent que par des machines que tu contrôles. Pas de logs tiers, pas de données revendues, pas de point de défaillance central.',
    about_how_title: 'Comment ça marche ?',
    about_how: 'Installe l\'agent UMBRA sur n\'importe quelle machine (Raspberry Pi, VPS, NAS, routeur). L\'agent se connecte automatiquement au réseau mesh et tu gères tout depuis le dashboard. WireGuard assure le chiffrement, Headscale gère la coordination.',
    about_open_title: 'Open-source',
    about_open: 'UMBRA est entièrement open-source. Le code est disponible sur ',
    about_contact_title: 'Contact',
    about_contact: 'Pour toute question, contacte-nous à '
  },
  en: {
    banner_text: 'UMBRA is available in public beta', banner_cta: 'Install UMBRA →',

    nav_why: 'Why UMBRA', nav_faq: 'FAQ', nav_how: 'How it works',
    nav_opensource: 'Open-source', nav_pricing: 'Pricing', nav_docs: 'Docs', nav_cta: 'Install UMBRA →',

    term_hosts: 'Pi, VPS, NAS', pill_4_soon: 'Desktop app',
    trust_fix: 'With UMBRA, the server that coordinates your network is yours. Your devices talk to each other directly over WireGuard, and nobody else holds the list.',
    hero_eyebrow: 'Public beta · Self-hosted · Free',
    hero_t1: 'Your machines.', hero_t2: 'One network.', hero_t3: 'No middleman.',
    hero_sub: 'UMBRA links your Pi, your VPS and your NAS into one private WireGuard network, run from your own server. Reach your homelab from anywhere without opening a single port.',
    hero_cta: 'Install UMBRA →', hero_docs: 'Read the docs',
    hero_note: 'Free · Open-source, Apache 2.0 · A Raspberry Pi is enough',

    prob_eyebrow: 'The problem',
    prob_t1: 'Reaching your homelab shouldn\'t depend on anyone.', prob_t2: 'Today, it usually does.',
    prob_1t: 'Opening ports means exposing yourself.', prob_1d: 'Every service you publish is scanned around the clock. One missed update is enough.',
    prob_2t: 'Hosted mesh networks keep the keys.', prob_2d: 'Their coordination server knows every device you own and decides who joins your network. If they change the rules, you follow.',
    prob_3t: 'Commercial VPNs don\'t go home.', prob_3d: 'They send you out to the internet through their servers. They don\'t take you to your NAS or your Pi.',
    prob_transition: 'There\'s another way.',

    term_eyebrow: 'From the command line', term_title: 'Built for devs.',
    term_sub: 'One command to connect a machine: the dashboard hands it to you, ready to paste. The agent installs, registers and starts.',

    pill_eyebrow: 'Features', pill_title: 'Everything your network needs, nothing that leaves home.',
    pill_1t: 'One-click exit node', pill_1d: 'Route your traffic out through your Pi or your VPS, from a café or from abroad. Switch exits from the dashboard.',
    pill_1_tag1: 'Exit node',
    pill_2t: 'Native WireGuard', pill_2d: 'A modern, simple, audited protocol, built into the Linux kernel.',
    pill_2_tag1: 'Kernel-native',
    pill_3t: '100% open-source', pill_3d: 'Dashboard, API and agent: all the code is on GitHub under the Apache 2.0 license. Read it, file an issue, open a PR.',
    pill_3_tag2: 'Signed agent',
    pill_4t: 'A real dashboard', pill_4d: 'Your nodes, their status, their traffic and where they are on a map, with alerts when one drops. The desktop app connects you in one click.',

    pill_5t: 'Sharing and teams',
    pill_5d: 'Invite your family or your team, share one specific node to read, connect to or administer. Every permission is explicit.',
    pill_5_tag1: 'Roles',
    pill_5_tag2: 'Per-node sharing',
    ss_alt: 'The UMBRA dashboard: node map, status, latency and load for each machine.',
    ss_caption: 'The real dashboard, on demo data.',

    how_note_label: 'Note',
    how_step3_status: 'connected',
    how_eyebrow: 'How it works', how_title: 'Zero manual configuration.',
    how_sub: 'No key exchange. No config files. One paste is all it takes to get everything running.',
    how_1t: 'Install UMBRA on your server', how_1d: 'Clone the repo on your Pi, VPS or NAS, set your domain in .env and run deploy.sh. Headscale, the API and the dashboard start in containers.',
    how_2t: 'Add a node with one command', how_2d: 'In the dashboard, name your node. UMBRA generates a command: paste it into the machine\'s terminal. The agent installs itself, WireGuard and authentication configure themselves.',
    how_3t: 'Connect from anywhere', how_3d: 'On your computer, the UMBRA app connects you in one click. On an Android phone, the official Tailscale client is all you need, pointed at your server. Your traffic only goes through your machines.',
    how_note: 'UMBRA doesn\'t provide any servers. You bring the infrastructure, UMBRA handles the rest.',

    os_eyebrow: 'Transparency', os_title: 'The code is public.',
    os_desc: 'Dashboard, API and Go agent are on GitHub under the Apache 2.0 license, and the agent binaries are signed. Read every commit, file an issue, open a PR.',
    os_btn: 'View the code on GitHub →',
    os_devices: 'Your devices', os_servers: 'Your servers',
    os_encrypted: 'E2E encrypted', os_via_infra: 'via your infra',
    os_notp_txt: 'No third party: your data only flows through your servers.',
    os_trust: 'No need to trust us.', os_code: 'Read the code.',

    pr_eyebrow: 'Pricing', pr_title: 'Free, and open-source.',
    pr_sub: 'No subscription, no credit card. The code is Apache 2.0: the version you install at home is yours, whatever happens next.',

    faq_eyebrow: 'Questions',
    faq_title: 'Before you start.',
    faq_q1: 'Why not Tailscale?',
    faq_a1: 'Tailscale is excellent, but its coordination server is theirs: it knows your devices and sets the rules. UMBRA runs that server at home (Headscale), and you keep the official Tailscale clients on your devices.',
    faq_q2: 'What about plain Headscale?',
    faq_a2: 'Headscale does the job, but from the command line, with no interface. UMBRA adds the dashboard, the agent that sets up a node in one command, metrics, alerts, exit nodes and sharing.',
    faq_q3: 'What do I need?',
    faq_a3: 'A Linux machine with Docker for the server (a Raspberry Pi is enough), a domain name managed on Cloudflare (the free plan is enough), and two open ports: 443/tcp and 3478/udp. Nodes run on Linux, amd64, arm64 or armv7.',
    faq_q4: 'What if my server goes down?',
    faq_a4: 'Existing connections keep working: traffic goes straight from one machine to another. You just can\'t add devices until it\'s back. The one exception: if that server is also your exit node.',
    faq_q5: 'Is it really free?',
    faq_a5: 'Yes, everything is free today. And since the code is Apache 2.0, the version you install at home stays yours and stays open, even if a paid offer appeared later.',
    faq_q6: 'Why "beta"?',
    faq_a6: 'UMBRA works and is used every day, but there are rough edges left: the desktop app is not code-signed yet, and there is no native mobile app. If something gets in your way, report it on GitHub.',
    use_eyebrow: 'Use cases', use_title: 'Who is it for?',
    use_1_label: 'Homelab', use_1_name: 'Your homelab, anywhere',
    use_1_quote: 'Jellyfin, Home Assistant, your NAS: all reachable from your laptop or phone, with nothing exposed to the internet.',
    use_2_label: 'Engineering team', use_2_name: 'The distributed team',
    use_2_quote: 'One node per site, one dashboard to see it all. Everyone gets their own rights, on the same private network.',
    use_3_label: 'Privacy', use_3_name: 'Your own exit node',
    use_3_quote: 'On the road, your traffic comes out at home. The hotel Wi-Fi only sees an encrypted tunnel.',

    cta_t1: 'Your network,', cta_t2: 'on your server.',
    cta_sub: 'About twenty minutes to install UMBRA. The docs guide you step by step, from the server to your first connected device.',
    cta_btn: 'Read the install guide →',
    cta_note: 'Free · Open-source · No account with us',

    docs_title: 'Documentation', docs_on_page: 'On this page', docs_prev: 'Previous', docs_next: 'Next',
    docs_edit: 'Edit this page on GitHub',
    docs_description: 'Install and use UMBRA: the server, nodes, connecting your devices, sharing and administration.',

    footer_sub: 'Self-hosted private network built on WireGuard and Headscale. Free and open-source.',
    footer_col1: 'Product', footer_col2: 'Developers', footer_col3: 'Company',
    footer_docs: 'Documentation', footer_api: 'API reference', footer_agent: 'Agent', footer_changelog: 'Changelog',
    footer_about: 'About', footer_contact: 'Contact', footer_privacy: 'Privacy', footer_terms: 'Terms',
    footer_copy: '© 2025-2026 UMBRA · Open-source · Privacy Policy',

    about_title: 'About UMBRA',
    about_intro: 'UMBRA was born from a simple frustration: why hand over your network traffic to corporations when you can manage it yourself?',
    about_origin_title: 'The origin',
    about_origin: 'As a computer science student, I wanted to deploy my own VPN nodes wherever I chose — at home, on a VPS, at a friend\'s place — with a real privacy guarantee. Existing solutions like Tailscale or Headscale are technically solid, but they lack an intuitive interface and features I needed day to day.',
    about_what_title: 'What UMBRA brings',
    about_what: 'UMBRA combines the best of WireGuard and Headscale with a web dashboard designed to be genuinely pleasant to use. Real-time monitoring, node management, alerts, and a polished user experience — everything the existing tools were missing.',
    about_why_title: 'Why self-hosted?',
    about_why: 'With a commercial VPN, you trust a third party with all your traffic. UMBRA flips the model: your data only flows through machines you control. No third-party logs, no data reselling, no central point of failure.',
    about_how_title: 'How does it work?',
    about_how: 'Install the UMBRA agent on any machine (Raspberry Pi, VPS, NAS, router). The agent connects to the mesh network automatically and you manage everything from the dashboard. WireGuard handles encryption, Headscale handles coordination.',
    about_open_title: 'Open-source',
    about_open: 'UMBRA is fully open-source. The code is available on ',
    about_contact_title: 'Contact',
    about_contact: 'For any questions, reach us at '
  }
}

export function useLandingT() {
  // No default: Nuxt writes a default into the cookie on load, which then
  // reads as a choice the visitor never made (see plugins/lang.client.ts).
  const langCookie = useCookie<Lang | undefined>('umbra-lang', {
    maxAge: 60 * 60 * 24 * 365,
    path: '/'
  })
  // useState partage l'état entre SSR et client, et entre composants
  const lang = useState<Lang>('umbra-lang', () => langCookie.value ?? 'en')

  function t(k: string): string {
    return TR[lang.value][k] ?? k
  }

  function setLang(l: Lang) {
    lang.value = l
    langCookie.value = l
  }

  // The documentation is a separate static site (apps/docs) served at /docs,
  // English at the root and French under /docs/fr. Plain links, not router
  // links: it is not part of this Nuxt app.
  function docsHref(page?: string): string {
    return `/docs/${lang.value === 'fr' ? 'fr/' : ''}${page ? `${page}/` : ''}`
  }

  return { lang: readonly(lang), t, setLang, docsHref }
}
