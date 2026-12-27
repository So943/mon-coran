/* Contenu de Mon élan : séances, routine du soir, étapes du Coran, sources. Aucune donnée personnelle ici. */
window.ELAN = {
  sport: {
    objectif: 3,
    repos: 90,
    blocs: [
      { nom: 'Fondation', txt: 'Tu trouves tes charges et tu soignes le geste. Chaque série finit avec 2 répétitions encore possibles.' },
      { nom: 'Construction', txt: 'Une série de plus sur les deux premiers exercices. Le volume monte, le geste reste propre.' },
      { nom: 'Intensité', txt: 'Plus lourd sur les deux premiers exercices : 6 à 10 répétitions.' }
    ],
    seances: {
      A: { nom: 'Bas du corps', duree: 50, genou: true, exos: [
        { id: 'hip', nom: 'Hip thrust', series: 4, min: 8, max: 12, pas: 5, depart: 20, astuce: 'Menton rentré, pousse dans les talons, serre les fessiers une seconde en haut.' },
        { id: 'presse', nom: 'Presse à cuisses', series: 3, min: 10, max: 12, pas: 5, depart: 40, astuce: 'Descends tant que le bas du dos reste collé au siège. Ne verrouille pas les genoux en haut.' },
        { id: 'legcurl', nom: 'Leg curl assis', series: 3, min: 10, max: 15, pas: 2.5, depart: 15, astuce: 'Plie vite, freine le retour sur 2 secondes.' },
        { id: 'legext', nom: 'Leg extension', series: 3, min: 12, max: 15, pas: 2.5, depart: 10, astuce: 'Léger et contrôlé. La moindre douleur au genou : tu allèges ou tu passes.' },
        { id: 'abd', nom: 'Abducteurs', series: 3, min: 12, max: 20, pas: 2.5, depart: 20, astuce: 'Buste droit, ouvre sans élan.' },
        { id: 'add', nom: 'Adducteurs', series: 3, min: 12, max: 20, pas: 2.5, depart: 20, astuce: 'Resserre lentement, freine le retour.' }
      ] },
      B: { nom: 'Haut du corps', duree: 50, exos: [
        { id: 'tirage', nom: 'Tirage vertical', series: 3, min: 8, max: 12, pas: 2.5, depart: 20, astuce: 'Tire la barre vers le haut de la poitrine, coudes vers les hanches.' },
        { id: 'pecs', nom: 'Presse pectoraux', series: 3, min: 8, max: 12, pas: 2.5, depart: 15, astuce: 'Épaules basses, omoplates serrées contre le dossier.' },
        { id: 'rowing', nom: 'Rowing assis', series: 3, min: 8, max: 12, pas: 2.5, depart: 20, astuce: 'Coudes en arrière, poitrine haute, sans te pencher.' },
        { id: 'epaules', nom: 'Presse épaules', series: 3, min: 8, max: 12, pas: 2.5, depart: 10, astuce: 'Pousse sans cambrer le bas du dos.' },
        { id: 'reverse', nom: 'Reverse pec deck', series: 3, min: 12, max: 15, pas: 2.5, depart: 10, astuce: 'Bras presque tendus, ouvre avec l’arrière des épaules.' },
        { id: 'curl', nom: 'Curl biceps', series: 2, min: 10, max: 15, pas: 1, depart: 5, astuce: 'Coudes collés au corps, pas d’élan.' },
        { id: 'triceps', nom: 'Extension triceps', series: 2, min: 10, max: 15, pas: 2.5, depart: 10, astuce: 'Coudes fixes, tends complètement.' }
      ] },
      C: { nom: 'Corps entier', duree: 50, genou: true, exos: [
        { id: 'presse', nom: 'Presse à cuisses', series: 3, min: 8, max: 12, pas: 5, depart: 40, astuce: 'Descends tant que le bas du dos reste collé au siège. Ne verrouille pas les genoux en haut.' },
        { id: 'traction', nom: 'Traction assistée', series: 3, min: 8, max: 12, pas: -5, depart: 40, aide: true, astuce: 'Le chiffre est l’aide de la machine : moins il y en a, plus c’est dur. Prise neutre, poitrine vers la barre.' },
        { id: 'pecs', nom: 'Presse pectoraux', series: 3, min: 8, max: 12, pas: 2.5, depart: 15, astuce: 'Épaules basses, omoplates serrées contre le dossier.' },
        { id: 'hip', nom: 'Hip thrust', series: 3, min: 10, max: 12, pas: 5, depart: 20, astuce: 'Menton rentré, pousse dans les talons, serre les fessiers une seconde en haut.' },
        { id: 'legcurl', nom: 'Leg curl', series: 3, min: 10, max: 15, pas: 2.5, depart: 15, astuce: 'Plie vite, freine le retour sur 2 secondes.' },
        { id: 'abdos', nom: 'Abdos machine', series: 2, min: 12, max: 15, pas: 2.5, depart: 10, astuce: 'Enroule le buste, souffle en descendant.' }
      ] },
      D: { nom: 'À la maison', duree: 25, maison: true, exos: [
        { id: 'shadow', nom: 'Shadow thaï', series: 5, min: 2, max: 2, u: 'min', corps: true, repos: 60, astuce: 'Jab, cross, crochets, genoux dans le vide. Sans coup de pied ni pivot si le genou tire. 1 minute de repos entre les rounds.' },
        { id: 'pont', nom: 'Pont fessier', series: 3, min: 12, max: 20, corps: true, repos: 45, astuce: 'Dos au sol, pousse dans les talons, serre en haut.' },
        { id: 'pompes', nom: 'Pompes mains surélevées', series: 3, min: 8, max: 12, corps: true, repos: 45, astuce: 'Mains sur un canapé ou une chaise calée, corps droit de la tête aux pieds.' },
        { id: 'gainage', nom: 'Gainage', series: 3, min: 30, max: 45, u: 's', corps: true, repos: 45, astuce: 'Sur les avant-bras, fessiers serrés, respire.' },
        { id: 'superman', nom: 'Superman', series: 3, min: 10, max: 15, corps: true, repos: 45, astuce: 'À plat ventre, décolle bras et jambes 2 secondes.' }
      ] }
    },
    mots: [
      ['Répétition', 'un mouvement complet, aller et retour.'],
      ['Série', 'un groupe de répétitions faites d’affilée, puis tu te reposes.'],
      ['3 × 8 à 12', '3 séries, entre 8 et 12 répétitions chacune.'],
      ['2 en réserve', 'tu arrêtes la série quand tu aurais encore pu en faire 2 proprement.']
    ],
    regle: 'Quand toutes tes séries arrivent en haut de la fourchette, l’appli monte la charge d’un cran. Sinon tu gardes la charge et tu vises une répétition de plus. Aller jusqu’à l’échec n’apporte rien de plus.'
  },
  soir: {
    objectif: 5,
    etapes: [
      { id: 'avion', t: 'Mode avion', min: 1, txt: 'Mode avion, luminosité au plus bas. Ce soir ton téléphone ne sert qu’à ça.', pq: 'Lire sur un écran lumineux le soir allonge l’endormissement, retarde l’horloge interne et fatigue le lendemain (Chang et al., PNAS, 2015).' },
      { id: 'douche', t: 'Douche chaude', min: 10, txt: 'Dix minutes, bien chaude. Tu laisses la journée sous l’eau.', pq: 'Une douche ou un bain chaud avant le coucher raccourcit l’endormissement d’environ 10 minutes (Haghayegh et al., Sleep Medicine Reviews, 2019). L’étude vise 1 à 2 heures avant : si tu peux, prends-la plus tôt.' },
      { id: 'soin', t: 'Soin du visage', min: 5, txt: 'Nettoyer, hydrater. Cinq minutes rien que pour toi.' },
      { id: 'sourate', t: 'Chocolat chaud et sourate', min: 15, txt: 'Ton chocolat, et la sourate de ton étape : tu écoutes, tu lis la phonétique, tu lis le sens.' },
      { id: 'ablutions', t: 'Ablutions', min: 4, txt: 'Comme pour la prière, puis au lit, couchée sur le côté droit.', pq: 'Le Prophète ﷺ a dit à Al-Bara ibn Azib : quand tu vas te coucher, fais tes ablutions comme pour la prière, puis couche-toi sur le côté droit (Bukhari 247).' },
      { id: 'qul', t: 'Les trois « Qoul »', min: 4, txt: 'Mains jointes, tu souffles dedans, tu récites Al-Ikhlas, Al-Falaq et An-Nas, puis tu passes les mains sur toi en commençant par la tête et le visage. Trois fois.', pq: 'Aïcha rapporte que le Prophète ﷺ le faisait chaque nuit en se couchant, trois fois (Bukhari 5017).' },
      { id: 'tasbih', t: 'Le tasbih du coucher', min: 4, txt: 'Tu touches le cercle à chaque parole.', pq: 'Le Prophète ﷺ l’a conseillé à sa fille Fatima et à Ali au moment de se coucher : « c’est meilleur pour vous qu’un serviteur » (Muslim 2727, Bukhari 6318).' },
      { id: 'doua', t: 'La dernière parole', min: 2, txt: 'Tu la dis, tu poses le téléphone loin du lit.', pq: 'Hudhayfa rapporte que le Prophète ﷺ disait cette parole en se couchant, et l’autre au réveil (Bukhari 6312).' }
    ],
    tasbih: [['Allâhou akbar', 'Allah est le plus grand', 34], ['Soubhân Allâh', 'Gloire à Allah', 33], ['Al-hamdou li-llâh', 'Louange à Allah', 33]],
    coucher: { ar: 'بِاسْمِكَ أَمُوتُ وَأَحْيَا', ph: 'Bismika amoûtou wa ahyâ', fr: 'C’est en Ton nom que je meurs et que je vis.' },
    reveil: { ph: 'Al-hamdou li-llâhi l-ladhî ahyânâ ba‘da mâ amâtanâ wa ilayhi n-nouchoûr', fr: 'Louange à Allah qui nous a rendu la vie après nous avoir fait mourir, et c’est vers Lui le retour.' }
  },
  coran: {
    etapes: [[1], [114, 113, 112], [111, 110], [109, 108], [107], [106], [105], [104], [103]],
    methode: ['Écoute le verset 3 fois en suivant la phonétique.', 'Répète-le à voix haute avec la phonétique.', 'Cache la phonétique et répète-le de tête.', 'Enchaîne depuis le verset 1, puis passe au suivant.'],
    legende: [['â î oû', 'la voyelle dure deux temps'], ['kh', 'un « r » raclé au fond de la gorge'], ['gh', 'le « r » français de « rue »'], ['dh', 'le « th » anglais de « this »'], ['th', 'le « th » anglais de « think »'], ['ch', 'comme dans « chat »'], ['q', 'un « k » dit au fond de la gorge'], ['‘ ou \'', 'un petit arrêt de la gorge'], ['lettre doublée', 'tu appuies dessus']],
    plus: 'https://so943.github.io/mon-coran/'
  },
  sources: [
    ['Sport', [
      ['Deux séances par semaine pour un même muscle font plus progresser qu’une seule, à volume égal.', 'Schoenfeld, Ogborn, Krieger, Sports Medicine, 2016', 'https://pubmed.ncbi.nlm.nih.gov/27102172/'],
      ['Monter la charge ou monter les répétitions : les deux font progresser.', 'Plotkin et al., PeerJ, 2022', 'https://pubmed.ncbi.nlm.nih.gov/36199287/'],
      ['Aller jusqu’à l’échec n’apporte pas d’avantage net par rapport à s’arrêter un peu avant.', 'Refalo et al., Sports Medicine, 2023', 'https://pubmed.ncbi.nlm.nih.gov/36334240/']
    ]],
    ['Sommeil', [
      ['Douche ou bain chaud avant le coucher : on s’endort plus vite.', 'Haghayegh et al., Sleep Medicine Reviews, 2019', 'https://pubmed.ncbi.nlm.nih.gov/31102877/'],
      ['Écran lumineux le soir : endormissement plus long, horloge décalée.', 'Chang et al., PNAS, 2015', 'https://pubmed.ncbi.nlm.nih.gov/25535358/']
    ]],
    ['Paroles du coucher', [
      ['Les trois sourates dans les mains, trois fois.', 'Sahih al-Bukhari 5017', 'https://sunnah.com/bukhari:5017'],
      ['Le tasbih du coucher, 34, 33, 33.', 'Sahih Muslim 2727 ; Sahih al-Bukhari 6318', 'https://sunnah.com/muslim:2727a'],
      ['« Bismika amoûtou wa ahyâ » et la parole du réveil.', 'Sahih al-Bukhari 6312', 'https://sunnah.com/bukhari:6312'],
      ['Ablutions et côté droit.', 'Sahih al-Bukhari 247', 'https://sunnah.com/bukhari:247']
    ]]
  ]
};
