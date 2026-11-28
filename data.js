/* Kochplaner – Grunddaten
 * Nährwerte pro 100 g / 100 ml (bei u:'stk' pro Stück), Richtwerte.
 * Preise: Schätzungen Edeka 2026, tierische Produkte in Bio-Qualität.
 * pk = Packungsgröße (bei lo:true = Gewicht eines Stücks, lose gekauft)
 * sh = Haltbarkeit in Tagen (nach Einkauf), v = Vorrat (nicht auf Einkaufsliste mit Preis)
 */
window.KP_DATA = (function () {
  const AREAS = [
    ['gemuese', 'Obst & Gemüse', '🥦'],
    ['brot', 'Brot & Backwaren', '🍞'],
    ['kuehl', 'Kühlregal & Molkerei', '🧀'],
    ['fleisch', 'Fleisch & Fisch', '🥩'],
    ['tk', 'Tiefkühl', '❄️'],
    ['trocken', 'Nudeln, Reis & Müsli', '🌾'],
    ['konserven', 'Konserven & Gläser', '🥫'],
    ['vorrat', 'Öl, Gewürze & Vorrat', '🧂'],
  ];

  // id: [Name, Bereich, Einheit, kcal, Eiweiß, Fett, KH, Packung, Preis, Haltbarkeit, Optionen]
  const I = {
    paprika:      ['Paprika', 'gemuese', 'g', 26, 1, 0.3, 4.6, 180, 0.85, 10, { lo: 1 }],
    zucchini:     ['Zucchini', 'gemuese', 'g', 17, 1.2, 0.3, 2.2, 300, 0.89, 7, { lo: 1 }],
    gurke:        ['Gurke', 'gemuese', 'g', 12, 0.6, 0.1, 1.8, 400, 0.79, 7, { lo: 1 }],
    kirschtomate: ['Kirschtomaten', 'gemuese', 'g', 20, 1, 0.3, 3, 250, 1.79, 7],
    babyspinat:   ['Babyspinat', 'gemuese', 'g', 23, 2.9, 0.4, 1.4, 125, 1.69, 3],
    zwiebel:      ['Zwiebeln', 'gemuese', 'g', 40, 1.1, 0.1, 7.6, 1000, 1.29, 30],
    karotte:      ['Karotten', 'gemuese', 'g', 41, 0.9, 0.2, 7, 1000, 1.29, 21],
    kartoffel:    ['Kartoffeln (festkochend)', 'gemuese', 'g', 77, 2, 0.1, 17, 1500, 2.29, 30],
    suesskartoffel: ['Süßkartoffeln', 'gemuese', 'g', 86, 1.6, 0.1, 18, 300, 0.99, 21, { lo: 1 }],
    kuerbis:      ['Hokkaido-Kürbis', 'gemuese', 'g', 50, 1.7, 0.2, 10, 1200, 2.49, 30, { lo: 1 }],
    rosenkohl:    ['Rosenkohl', 'gemuese', 'g', 43, 3.4, 0.3, 5, 500, 2.29, 7],
    apfel:        ['Äpfel', 'gemuese', 'g', 52, 0.3, 0.2, 12, 150, 0.45, 21, { lo: 1 }],
    banane:       ['Bananen', 'gemuese', 'g', 89, 1.1, 0.3, 20, 120, 0.25, 5, { lo: 1 }],
    zitrone:      ['Zitronen', 'gemuese', 'g', 29, 1.1, 0.3, 3.2, 100, 0.45, 21, { lo: 1 }],
    lauchzwiebel: ['Frühlingszwiebeln', 'gemuese', 'g', 32, 1.8, 0.2, 4.7, 100, 0.79, 5],
    rotebete:     ['Rote Bete (vorgegart)', 'gemuese', 'g', 43, 1.6, 0.2, 8.6, 500, 1.49, 14],
    knoblauch:    ['Knoblauch', 'gemuese', 'g', 140, 6, 0.5, 28, 50, 0.59, 30, { v: 1 }],

    vollkornbrot: ['Vollkornbrot', 'brot', 'g', 210, 7, 1.5, 38, 500, 1.89, 5, { fz: 1 }],
    wraps:        ['Vollkorn-Wraps', 'brot', 'g', 300, 9, 6, 48, 370, 1.99, 14],

    skyr:         ['Bio-Skyr natur', 'kuehl', 'g', 63, 11, 0.2, 4, 450, 1.99, 14],
    quark:        ['Bio-Magerquark', 'kuehl', 'g', 67, 12, 0.2, 4, 500, 1.79, 14],
    joghurt:      ['Bio-Naturjoghurt 3,5 %', 'kuehl', 'g', 66, 3.8, 3.5, 4.7, 500, 1.39, 10],
    huettenkaese: ['Bio-Hüttenkäse', 'kuehl', 'g', 98, 12, 4.3, 2.6, 200, 1.49, 10],
    milch:        ['Bio-Milch 1,5 %', 'kuehl', 'ml', 46, 3.4, 1.5, 4.8, 1000, 1.45, 7],
    feta:         ['Bio-Feta', 'kuehl', 'g', 264, 17, 21, 0.5, 200, 2.69, 7],
    halloumi:     ['Bio-Halloumi', 'kuehl', 'g', 320, 22, 25, 2, 200, 3.29, 14],
    parmesan:     ['Bio-Parmesan', 'kuehl', 'g', 392, 33, 28, 0, 150, 3.49, 30],
    eier:         ['Bio-Eier (M)', 'kuehl', 'stk', 80, 7, 5.5, 0.4, 10, 3.99, 28],
    tofu:         ['Bio-Tofu natur', 'kuehl', 'g', 120, 12.6, 7.1, 0.8, 200, 1.89, 7],
    hummus:       ['Hummus', 'kuehl', 'g', 280, 7.5, 22, 10, 200, 1.99, 7],

    haehnchen:    ['Bio-Hähnchenbrust', 'fleisch', 'g', 110, 23.5, 1.5, 0, 400, 10.99, 3, { fz: 1 }],
    schweinefilet: ['Bio-Schweinefilet', 'fleisch', 'g', 120, 21, 4, 0, 400, 10.49, 3, { fz: 1 }],

    lachs_tk:     ['Bio-Lachsfilet (TK)', 'tk', 'g', 208, 20, 13.4, 0, 250, 6.49, 180],
    kabeljau_tk:  ['Kabeljaufilet MSC (TK)', 'tk', 'g', 77, 18, 0.7, 0, 400, 6.99, 180],
    beeren_tk:    ['Beerenmischung (TK)', 'tk', 'g', 45, 1, 0.4, 7.5, 750, 3.99, 180],
    spinat_tk:    ['Blattspinat (TK)', 'tk', 'g', 22, 2.5, 0.4, 1, 450, 1.39, 180],
    brokkoli_tk:  ['Brokkoli (TK)', 'tk', 'g', 28, 3, 0.3, 2.5, 750, 1.89, 180],
    erbsen_tk:    ['Erbsen (TK)', 'tk', 'g', 70, 5.4, 0.4, 9.4, 750, 1.69, 180],
    edamame_tk:   ['Edamame geschält (TK)', 'tk', 'g', 121, 12, 5.2, 5, 400, 2.99, 180],
    bohnen_tk:    ['Grüne Bohnen (TK)', 'tk', 'g', 31, 1.8, 0.2, 4.3, 750, 1.99, 180],

    haferflocken: ['Haferflocken (zart)', 'trocken', 'g', 372, 13.5, 7, 58.7, 500, 0.89, 365],
    chia:         ['Chiasamen', 'trocken', 'g', 486, 17, 31, 8, 200, 2.49, 365],
    leinsamen:    ['Leinsamen geschrotet', 'trocken', 'g', 534, 18, 42, 1.6, 250, 1.49, 365],
    kuerbiskerne: ['Kürbiskerne', 'trocken', 'g', 590, 30, 49, 4, 200, 2.49, 365],
    nudeln_vk:    ['Vollkornnudeln', 'trocken', 'g', 350, 13, 2.5, 63, 500, 1.09, 365],
    naturreis:    ['Naturreis', 'trocken', 'g', 350, 7.5, 2.7, 72, 1000, 2.49, 365],
    quinoa:       ['Quinoa', 'trocken', 'g', 368, 14, 6, 57, 400, 2.99, 365],
    bulgur:       ['Bulgur', 'trocken', 'g', 345, 12, 1.5, 65, 500, 1.49, 365],
    rote_linsen:  ['Rote Linsen', 'trocken', 'g', 340, 24, 1.5, 48, 500, 1.79, 365],

    linsen_dose:  ['Linsen (Dose, abgetropft)', 'konserven', 'g', 95, 7.5, 0.5, 12, 265, 0.99, 365],
    kichererbsen: ['Kichererbsen (Dose, abgetropft)', 'konserven', 'g', 125, 7, 2.5, 16, 240, 0.89, 365],
    kidney:       ['Kidneybohnen (Dose, abgetropft)', 'konserven', 'g', 105, 7.5, 0.5, 13, 250, 0.79, 365],
    mais:         ['Mais (Dose, abgetropft)', 'konserven', 'g', 85, 2.9, 1.2, 15, 285, 0.99, 365],
    passata:      ['Passierte Tomaten', 'konserven', 'g', 30, 1.4, 0.2, 5, 500, 0.69, 365],
    tomaten_dose: ['Gehackte Tomaten (Dose)', 'konserven', 'g', 22, 1.2, 0.2, 3.5, 400, 0.69, 365],
    kokosmilch:   ['Kokosmilch', 'konserven', 'ml', 170, 1.5, 17, 2.5, 400, 1.79, 365],
    thunfisch:    ['Thunfisch naturell MSC (Dose)', 'konserven', 'g', 116, 26, 1, 0, 120, 2.29, 365],

    olivenoel:    ['Olivenöl', 'vorrat', 'ml', 884, 0, 100, 0, 750, 6.99, 365, { v: 1 }],
    honig:        ['Honig', 'vorrat', 'g', 304, 0.4, 0, 75, 500, 4.99, 365, { v: 1 }],
    sojasauce:    ['Sojasauce', 'vorrat', 'ml', 60, 8, 0, 5, 250, 2.49, 365, { v: 1 }],
    kakao:        ['Backkakao (ungesüßt)', 'vorrat', 'g', 350, 20, 11, 15, 125, 2.29, 365, { v: 1 }],
    proteinpulver: ['Proteinpulver (neutral/Vanille)', 'vorrat', 'g', 380, 75, 6, 7, 1000, 24.99, 365, { v: 1 }],
  };

  const ING = {};
  for (const [id, a] of Object.entries(I)) {
    const o = a[10] || {};
    ING[id] = { id, n: a[0], c: a[1], u: a[2], k: a[3], p: a[4], f: a[5], kh: a[6], pk: a[7], pr: a[8], sh: a[9], lo: !!o.lo, v: !!o.v, fz: !!o.fz };
  }

  /* Rezepte
   * t: fruehstueck | prep | abend | snack
   * tags: veg | fisch | schwein  (Grundgericht; Eiweiß-Extra für "er" ist erlaubt)
   * ing: [Zutat, Menge Person A ("er"), Menge Person B ("sie")] pro Portion/Tag
   */
  const R = [
    // ---------- Frühstück (Overnight Oats & Co.) ----------
    { id: 'f_beeren', n: 'Beeren-Chia-Oats', t: 'fruehstueck', e: '🫐', tags: ['veg'], time: 10, active: 10, kalt: 1,
      ing: [['haferflocken', 70, 40], ['skyr', 250, 150], ['milch', 100, 80], ['beeren_tk', 100, 100], ['chia', 10, 10]],
      vorrat: 'Zimt',
      steps: ['Haferflocken, Chia und Milch im Glas verrühren.', 'Skyr darauf geben, gefrorene Beeren obenauf – sie tauen über Nacht.', 'Deckel drauf, im Kühlschrank 3 Tage haltbar.'] },
    { id: 'f_apfel', n: 'Apfel-Zimt-Oats mit Kürbiskernen', t: 'fruehstueck', e: '🍎', tags: ['veg'], time: 10, active: 10, kalt: 1,
      ing: [['haferflocken', 70, 40], ['quark', 200, 150], ['milch', 120, 80], ['apfel', 120, 100], ['kuerbiskerne', 10, 10]],
      vorrat: 'Zimt',
      steps: ['Apfel grob reiben (Schale dran lassen).', 'Mit Haferflocken, Milch, Quark und viel Zimt verrühren.', 'In Gläser füllen, Kürbiskerne erst morgens oder separat obenauf.'] },
    { id: 'f_kakao', n: 'Kakao-Bananen-Oats', t: 'fruehstueck', e: '🍫', tags: ['veg'], time: 10, active: 10, kalt: 1,
      ing: [['haferflocken', 70, 40], ['skyr', 200, 150], ['milch', 150, 80], ['banane', 100, 50], ['kakao', 10, 8], ['chia', 0, 8]],
      vorrat: '',
      steps: ['Banane zerdrücken.', 'Mit Haferflocken, Kakao, Milch (und Chia) verrühren.', 'Skyr unterheben, in Gläser füllen, über Nacht kühlen.'] },
    { id: 'f_muffins', n: 'Herzhafte Ei-Muffins mit Spinat & Feta', t: 'fruehstueck', e: '🧁', tags: ['veg'], time: 30, active: 10, dev: ['Ofen'],
      ing: [['eier', 4, 2], ['huettenkaese', 100, 80], ['spinat_tk', 80, 80], ['feta', 30, 20], ['paprika', 60, 60], ['vollkornbrot', 80, 40]],
      vorrat: 'Salz, Pfeffer, Muskat',
      steps: ['Ofen auf 180 °C Umluft. Spinat auftauen und gut ausdrücken, Paprika würfeln.', 'Eier mit Hüttenkäse verquirlen, würzen, Gemüse und zerbröselten Feta unterrühren.', 'In ein Muffinblech (Silikon oder gefettet) füllen, ca. 20 Min. backen.', 'Abkühlen lassen, in Dosen – 4 Tage haltbar. Mit Vollkornbrot essen.'] },

    // ---------- Meal Prep Mittag ----------
    { id: 'p_bolo', n: 'Linsen-Bolognese mit Vollkornpasta', t: 'prep', e: '🍝', tags: ['veg'], time: 35, active: 15, dev: ['TM'], frz: 1,
      ing: [['rote_linsen', 70, 45], ['nudeln_vk', 90, 40], ['passata', 200, 200], ['karotte', 60, 60], ['zwiebel', 40, 40], ['olivenoel', 8, 4], ['parmesan', 15, 10]],
      vorrat: 'Knoblauch, Tomatenmark, Oregano, Gemüsebrühe',
      steps: ['Zwiebel, Knoblauch und Karotte in den Thermomix: 5 Sek./Stufe 5, mit Öl 3 Min./120 °C/Stufe 1 dünsten.', 'Tomatenmark 1 Min./120 °C mitdünsten.', 'Linsen, Passata, Brühe (ca. 150 ml je Person) und Gewürze dazu: 15 Min./100 °C/Linkslauf/Stufe 1.', 'Parallel die Nudeln al dente kochen.', 'Getrennt oder gemischt in die Dosen, Parmesan obenauf.'] },
    { id: 'p_curry', n: 'Kichererbsen-Spinat-Curry mit Reis', t: 'prep', e: '🍛', tags: ['veg'], time: 35, active: 15, frz: 1,
      ing: [['kichererbsen', 150, 120], ['spinat_tk', 100, 100], ['tomaten_dose', 150, 150], ['kokosmilch', 60, 40], ['zwiebel', 40, 40], ['naturreis', 80, 40], ['haehnchen', 120, 0], ['skyr', 0, 80]],
      vorrat: 'Knoblauch, Ingwer, Currypulver, Kreuzkümmel, Salz',
      steps: ['Naturreis aufsetzen (ca. 30 Min.).', 'Für dich: Hähnchen würfeln, scharf anbraten, beiseitestellen.', 'Zwiebel, Knoblauch, Ingwer anschwitzen, Curry & Kreuzkümmel kurz mitrösten.', 'Tomaten, Kokosmilch, Kichererbsen und Spinat dazu, 10 Min. köcheln.', 'Abfüllen: in deine Dosen das Hähnchen, in ihre einen Klecks Skyr.'] },
    { id: 'p_chili', n: 'Chili sin Carne', t: 'prep', e: '🌶️', tags: ['veg'], time: 35, active: 15, dev: ['TM'], frz: 1,
      ing: [['kidney', 150, 120], ['mais', 60, 40], ['paprika', 100, 100], ['tomaten_dose', 200, 200], ['zwiebel', 40, 40], ['rote_linsen', 40, 30], ['naturreis', 80, 20], ['skyr', 100, 80], ['olivenoel', 8, 4]],
      vorrat: 'Knoblauch, Chili, Kreuzkümmel, Paprikapulver, Kakao (1 TL)',
      steps: ['Naturreis aufsetzen.', 'Zwiebel & Knoblauch im Thermomix 5 Sek./Stufe 5, mit Öl 3 Min./120 °C dünsten.', 'Paprika würfeln, mit Tomaten, Linsen, Gewürzen und etwas Wasser dazu: 15 Min./100 °C/Linkslauf.', 'Bohnen und Mais zufügen, 3 Min./100 °C/Linkslauf.', 'Mit Reis abfüllen, Skyr als Topping separat.'] },
    { id: 'p_bulgur', n: 'Bulgur-Salat mit Feta & Kichererbsen', t: 'prep', e: '🥗', tags: ['veg'], time: 25, active: 20, kalt: 1,
      ing: [['bulgur', 75, 30], ['kichererbsen', 100, 100], ['edamame_tk', 0, 50], ['gurke', 100, 100], ['paprika', 80, 80], ['kirschtomate', 100, 100], ['feta', 50, 40], ['olivenoel', 10, 6], ['zitrone', 20, 15], ['haehnchen', 120, 0]],
      vorrat: 'Minze oder Petersilie (TK), Salz, Pfeffer',
      steps: ['Bulgur mit kochendem Wasser übergießen, 10 Min. quellen lassen.', 'Für dich: Hähnchen in Streifen im Airfryer 12 Min./200 °C.', 'Gemüse würfeln, Kichererbsen abspülen, Edamame kurz auftauen.', 'Alles mit Zitrone, Öl und Kräutern mischen, Feta darüber bröseln.', 'Kalt essen – Dressing hält den Salat 3 Tage frisch.'] },
    { id: 'p_quinoa', n: 'Ofengemüse-Quinoa mit Halloumi', t: 'prep', e: '🫑', tags: ['veg'], time: 40, active: 15, dev: ['Ofen'],
      ing: [['quinoa', 70, 35], ['suesskartoffel', 150, 100], ['paprika', 100, 100], ['zucchini', 100, 150], ['zwiebel', 40, 40], ['halloumi', 80, 40], ['olivenoel', 10, 6], ['skyr', 100, 80]],
      vorrat: 'Paprikapulver, Kreuzkümmel, Knoblauch, Salz',
      steps: ['Ofen 200 °C Umluft. Süßkartoffel, Paprika, Zucchini, Zwiebel würfeln, mit Öl & Gewürzen aufs Blech.', '25 Min. rösten, nach 15 Min. Halloumi-Würfel dazugeben.', 'Quinoa gründlich spülen, in doppelter Menge Wasser 15 Min. kochen.', 'Skyr mit Knoblauch, Salz und Zitrone als Dip anrühren.', 'Quinoa, Gemüse und Halloumi in Dosen, Dip separat.'] },
    { id: 'p_tofu', n: 'Asia-Tofu-Bowl mit Edamame', t: 'prep', e: '🥢', tags: ['veg'], time: 35, active: 15, dev: ['AF'], kalt: 1,
      ing: [['tofu', 200, 150], ['edamame_tk', 100, 80], ['naturreis', 80, 30], ['karotte', 80, 80], ['brokkoli_tk', 150, 150], ['lauchzwiebel', 15, 15], ['sojasauce', 20, 15], ['olivenoel', 10, 5], ['honig', 5, 0]],
      vorrat: 'Ingwer, Knoblauch, Sesam (optional), Chili',
      steps: ['Naturreis aufsetzen.', 'Tofu trocken tupfen, würfeln, mit etwas Sojasauce & Öl marinieren, im Airfryer 15 Min./200 °C knusprig.', 'Brokkoli und Edamame kurz in Salzwasser garen, Karotten in Streifen raspeln.', 'Sauce: Sojasauce, Ingwer, Knoblauch, (Honig nur für dich).', 'In Bowls schichten, Frühlingszwiebel drüber – warm oder kalt essbar.'] },
    { id: 'p_lachs', n: 'Lachs-Süßkartoffel-Bowl mit Brokkoli', t: 'prep', e: '🐟', tags: ['fisch'], time: 30, active: 10, dev: ['Ofen'],
      ing: [['lachs_tk', 150, 110], ['suesskartoffel', 250, 150], ['brokkoli_tk', 200, 200], ['naturreis', 40, 0], ['skyr', 80, 60], ['olivenoel', 5, 3]],
      vorrat: 'Zitrone, Dill (TK), Salz, Pfeffer',
      steps: ['Lachs über Nacht im Kühlschrank auftauen.', 'Ofen 200 °C. Süßkartoffel würfeln, mit Öl 15 Min. vorbacken.', 'Lachs und Brokkoli aufs Blech dazu, weitere 12–15 Min.', 'Für dich zusätzlich Naturreis kochen.', 'Skyr mit Dill und Zitrone als Dip. Hält 3 Tage im Kühlschrank.'] },
    { id: 'p_schwein', n: 'Paprika-Pfanne mit Schweinefilet & Reis', t: 'prep', e: '🥘', tags: ['schwein'], time: 30, active: 20,
      ing: [['schweinefilet', 180, 120], ['paprika', 150, 150], ['zwiebel', 50, 50], ['zucchini', 100, 150], ['naturreis', 90, 40], ['olivenoel', 10, 6]],
      vorrat: 'Paprikapulver edelsüß, Knoblauch, Salz, Pfeffer',
      steps: ['Naturreis aufsetzen.', 'Schweinefilet in Streifen schneiden, portionsweise scharf anbraten, herausnehmen.', 'Zwiebel, Paprika und Zucchini in Streifen in derselben Pfanne 6–8 Min. braten.', 'Fleisch zurück, mit Paprikapulver und einem Schuss Wasser abschmecken.', 'Mit Reis abfüllen.'] },
    { id: 'p_linsensalat', n: 'Linsensalat mit Roter Bete, Feta & Ei', t: 'prep', e: '🥬', tags: ['veg'], time: 20, active: 15, kalt: 1,
      ing: [['linsen_dose', 250, 200], ['rotebete', 150, 150], ['feta', 50, 30], ['eier', 2, 1], ['kuerbiskerne', 15, 10], ['olivenoel', 8, 5]],
      vorrat: 'Senf, Apfelessig, Salz, Pfeffer',
      steps: ['Eier 9 Min. hart kochen.', 'Linsen abspülen, Rote Bete würfeln.', 'Dressing aus Senf, Essig, Öl, Salz und Pfeffer.', 'Alles mischen, Feta bröseln, Ei halbieren, Kürbiskerne separat oder obenauf.'] },

    // ---------- Abendessen ----------
    { id: 'a_feta', n: 'Ofen-Feta mit Tomaten & Vollkornnudeln', t: 'abend', e: '🍅', tags: ['veg'], time: 30, active: 10, dev: ['Ofen'],
      ing: [['feta', 100, 60], ['kirschtomate', 200, 200], ['paprika', 100, 100], ['nudeln_vk', 90, 45], ['kichererbsen', 0, 60], ['babyspinat', 0, 50], ['olivenoel', 8, 4], ['haehnchen', 100, 0]],
      vorrat: 'Knoblauch, Oregano, Chiliflocken',
      steps: ['Ofen 200 °C. Tomaten, Paprika, Knoblauch (und ihre Kichererbsen) in eine Form, Feta in die Mitte, Öl & Oregano drüber.', 'Für dich: Hähnchen gewürzt mit in die Form oder in den Airfryer (12 Min./200 °C).', '20 Min. backen, parallel Nudeln kochen.', 'Feta zerdrücken, mit Nudeln und Spinat vermengen.'] },
    { id: 'a_shakshuka', n: 'Shakshuka mit Kichererbsen & Vollkornbrot', t: 'abend', e: '🍳', tags: ['veg'], time: 25, active: 15,
      ing: [['eier', 3, 2], ['tomaten_dose', 250, 250], ['paprika', 100, 100], ['zwiebel', 50, 50], ['kichererbsen', 80, 60], ['feta', 30, 20], ['olivenoel', 8, 3], ['vollkornbrot', 120, 40]],
      vorrat: 'Knoblauch, Kreuzkümmel, Paprikapulver, Petersilie',
      steps: ['Zwiebel, Paprika und Knoblauch in der Pfanne 5 Min. anbraten, Gewürze kurz mitrösten.', 'Tomaten und Kichererbsen dazu, 8 Min. einköcheln.', 'Mulden formen, Eier hineinschlagen, Deckel drauf, 6–8 Min. stocken lassen.', 'Feta drüber, mit Brot servieren.'] },
    { id: 'a_lachs', n: 'Lachs aus dem Airfryer mit Ofenkartoffeln & Kräuterquark', t: 'abend', e: '🐠', tags: ['fisch'], time: 30, active: 10, dev: ['AF', 'Ofen'],
      ing: [['lachs_tk', 150, 110], ['kartoffel', 350, 150], ['quark', 150, 100], ['bohnen_tk', 150, 200], ['olivenoel', 8, 3]],
      vorrat: 'Kräuter (TK), Zitrone, Salz, Pfeffer',
      steps: ['Lachs morgens in den Kühlschrank zum Auftauen legen.', 'Kartoffeln halbieren, mit Öl & Salz bei 200 °C 25 Min. in den Ofen.', 'Lachs würzen, im Airfryer 9–10 Min./180 °C.', 'Bohnen 6 Min. kochen. Quark mit Kräutern, Zitrone, Salz verrühren.'] },
    { id: 'a_dal', n: 'Rotes Linsen-Dal mit Naturreis', t: 'abend', e: '🥣', tags: ['veg'], time: 30, active: 10, dev: ['TM'], frz: 1,
      ing: [['rote_linsen', 90, 60], ['tomaten_dose', 200, 200], ['kokosmilch', 60, 40], ['zwiebel', 50, 50], ['karotte', 80, 80], ['spinat_tk', 100, 100], ['naturreis', 60, 25], ['skyr', 150, 80]],
      vorrat: 'Knoblauch, Ingwer, Kurkuma, Garam Masala, Gemüsebrühe',
      steps: ['Reis aufsetzen.', 'Zwiebel, Knoblauch, Ingwer, Karotte im Thermomix 5 Sek./Stufe 5, mit etwas Öl 3 Min./120 °C.', 'Gewürze, Linsen, Tomaten, Kokosmilch und 300 ml Brühe: 15 Min./100 °C/Stufe 1.', 'Spinat dazu, 3 Min./100 °C/Linkslauf.', 'Mit Reis und einem Klecks Skyr servieren.'] },
    { id: 'a_kabeljau', n: 'Kabeljau in Tomatensoße mit Ofengemüse', t: 'abend', e: '🐟', tags: ['fisch'], time: 30, active: 10, dev: ['Ofen'],
      ing: [['kabeljau_tk', 250, 180], ['tomaten_dose', 200, 200], ['zucchini', 150, 150], ['paprika', 100, 100], ['zwiebel', 50, 50], ['kartoffel', 350, 150], ['feta', 30, 20], ['olivenoel', 10, 5]],
      vorrat: 'Knoblauch, Oregano, Zitrone',
      steps: ['Kabeljau morgens zum Auftauen in den Kühlschrank.', 'Ofen 200 °C. Kartoffeln würfeln, 10 Min. vorbacken.', 'Zucchini, Paprika, Zwiebel, Tomaten und Gewürze zu den Kartoffeln in die Form.', 'Fisch obenauf, Feta drüber, weitere 15–18 Min. backen.'] },
    { id: 'a_kuerbis', n: 'Kürbis-Kokos-Suppe mit Röst-Kichererbsen', t: 'abend', e: '🎃', tags: ['veg'], time: 30, active: 10, dev: ['TM', 'AF'], frz: 1,
      ing: [['kuerbis', 400, 350], ['karotte', 100, 80], ['zwiebel', 50, 50], ['kokosmilch', 60, 40], ['kichererbsen', 150, 100], ['kuerbiskerne', 15, 10], ['skyr', 100, 80], ['vollkornbrot', 60, 0]],
      vorrat: 'Ingwer, Gemüsebrühe, Curry, Paprikapulver',
      steps: ['Kürbis (mit Schale), Karotte, Zwiebel, Ingwer grob schneiden, im Thermomix 5 Sek./Stufe 5.', 'Mit Brühe (ca. 300 ml je Person) 20 Min./100 °C/Stufe 1 kochen.', 'Parallel Kichererbsen mit Paprikapulver im Airfryer 12 Min./200 °C rösten.', 'Kokosmilch dazu, 1 Min./Stufe 4–8 pürieren.', 'Mit Kichererbsen, Kernen und Skyr toppen.'] },
    { id: 'a_paprika', n: 'Gefüllte Paprika mit Reis, Linsen & Feta', t: 'abend', e: '🫑', tags: ['veg'], time: 40, active: 15, dev: ['Ofen'],
      ing: [['paprika', 300, 300], ['naturreis', 60, 25], ['linsen_dose', 150, 120], ['feta', 60, 30], ['huettenkaese', 100, 60], ['passata', 200, 200], ['zwiebel', 40, 40], ['olivenoel', 5, 3]],
      vorrat: 'Knoblauch, Oregano, Paprikapulver',
      steps: ['Reis kochen (oder Rest vom Prep-Tag nutzen).', 'Ofen 200 °C. Paprika halbieren, entkernen.', 'Reis, Linsen, Zwiebel, Hüttenkäse, Gewürze mischen, Paprika füllen.', 'Passata in die Form, Paprika drauf, Feta drüber, 25 Min. backen.'] },
    { id: 'a_puffer', n: 'Zucchini-Puffer mit Joghurt-Dip & Salat', t: 'abend', e: '🥒', tags: ['veg'], time: 30, active: 15, dev: ['AF'],
      ing: [['zucchini', 300, 250], ['eier', 3, 2], ['haferflocken', 50, 25], ['feta', 50, 30], ['skyr', 150, 100], ['gurke', 100, 100], ['kirschtomate', 100, 100], ['olivenoel', 8, 4]],
      vorrat: 'Knoblauch, Dill, Salz, Pfeffer',
      steps: ['Zucchini grob raspeln, salzen, 5 Min. ziehen lassen und kräftig ausdrücken.', 'Mit Eiern, Haferflocken und Feta mischen.', 'Kleine Puffer formen, mit Öl bepinseln, im Airfryer 12–14 Min./190 °C (einmal wenden).', 'Skyr mit Knoblauch und Dill, dazu Gurken-Tomaten-Salat.'] },
    { id: 'a_rosenkohl', n: 'Rosenkohl-Kartoffel-Pfanne mit Spiegelei', t: 'abend', e: '🥔', tags: ['veg'], time: 35, active: 10, dev: ['Ofen'],
      ing: [['rosenkohl', 250, 250], ['kartoffel', 350, 150], ['zwiebel', 50, 50], ['eier', 3, 2], ['olivenoel', 12, 6], ['parmesan', 15, 10]],
      vorrat: 'Salz, Pfeffer, Muskat, Senf',
      steps: ['Ofen 210 °C. Kartoffeln würfeln, Rosenkohl halbieren, Zwiebel in Spalten.', 'Mit Öl und Salz aufs Blech, 25–30 Min. rösten.', 'Kurz vor Ende Spiegeleier braten.', 'Parmesan über das Gemüse, Eier obenauf.'] },
    { id: 'a_wraps', n: 'Vollkorn-Wraps mit Bohnen & Hüttenkäse', t: 'abend', e: '🌯', tags: ['veg'], time: 20, active: 20,
      ing: [['wraps', 124, 62], ['kidney', 120, 100], ['mais', 50, 40], ['paprika', 100, 100], ['huettenkaese', 150, 120], ['gurke', 50, 50], ['babyspinat', 20, 30], ['haehnchen', 80, 0]],
      vorrat: 'Kreuzkümmel, Paprikapulver, Limette oder Zitrone',
      steps: ['Für dich: Hähnchen in Streifen mit Gewürzen anbraten.', 'Bohnen und Mais mit Gewürzen kurz erwärmen, leicht zerdrücken.', 'Paprika und Gurke in Streifen schneiden.', 'Wraps kurz in der Pfanne erwärmen, füllen, aufrollen.'] },
    { id: 'a_medaillons', n: 'Schweinemedaillons mit grünen Bohnen & Kartoffeln', t: 'abend', e: '🍖', tags: ['schwein'], time: 30, active: 20,
      ing: [['schweinefilet', 200, 130], ['bohnen_tk', 200, 250], ['kartoffel', 400, 180], ['zwiebel', 30, 30], ['olivenoel', 12, 6]],
      vorrat: 'Senf, Thymian, Salz, Pfeffer',
      steps: ['Kartoffeln kochen (ca. 20 Min.).', 'Filet in 3 cm dicke Medaillons schneiden, 3 Min. je Seite braten, kurz ruhen lassen.', 'Bohnen 6 Min. garen, mit angebratenen Zwiebeln schwenken.', 'Bratensatz mit Senf und etwas Wasser zur Soße loskochen.'] },
    { id: 'a_tofucurry', n: 'Gemüse-Tofu-Curry mit Kokosmilch', t: 'abend', e: '🍲', tags: ['veg'], time: 30, active: 15,
      ing: [['tofu', 200, 150], ['brokkoli_tk', 150, 150], ['paprika', 100, 100], ['karotte', 80, 80], ['kokosmilch', 80, 50], ['naturreis', 80, 30], ['edamame_tk', 50, 0], ['sojasauce', 10, 8]],
      vorrat: 'Currypaste oder -pulver, Ingwer, Knoblauch, Limette',
      steps: ['Reis aufsetzen.', 'Tofu würfeln und knusprig anbraten (oder Airfryer 15 Min./200 °C).', 'Karotte und Paprika anbraten, Currypaste kurz mitrösten.', 'Kokosmilch, etwas Wasser und Brokkoli (+ Edamame) dazu, 8 Min. köcheln.', 'Tofu unterheben, mit Sojasauce abschmecken.'] },
    { id: 'a_thunfisch', n: 'Vollkornpasta mit Thunfisch, Erbsen & Tomaten', t: 'abend', e: '🍝', tags: ['fisch'], time: 20, active: 15,
      ing: [['nudeln_vk', 100, 45], ['thunfisch', 120, 90], ['erbsen_tk', 100, 100], ['passata', 200, 200], ['zwiebel', 40, 40], ['olivenoel', 8, 4], ['parmesan', 10, 5]],
      vorrat: 'Knoblauch, Oregano, Zitrone',
      steps: ['Nudeln kochen, in den letzten 3 Minuten die Erbsen mitgaren.', 'Zwiebel und Knoblauch andünsten, Passata dazu, 5 Min. köcheln.', 'Thunfisch zerpflücken und unterheben, nur erwärmen.', 'Mit Nudeln mischen, Parmesan drüber.'] },

    // ---------- Snacks (werden automatisch passend zu euren Zielen verteilt) ----------
    { id: 's_skyr', n: 'Skyr mit Beeren', t: 'snack', e: '🍓', tags: ['veg'], time: 2, ing: [['skyr', 200, 200], ['beeren_tk', 100, 100]], steps: ['Beeren am Vorabend in den Skyr geben.'] },
    { id: 's_shake', n: 'Proteinshake', t: 'snack', e: '🥤', tags: ['veg'], time: 2, nur: 'er', ing: [['proteinpulver', 30, 0], ['milch', 300, 0]], steps: ['Nach dem Training shaken.'] },
    { id: 's_huette', n: 'Hüttenkäse mit Apfel', t: 'snack', e: '🍏', tags: ['veg'], time: 3, ing: [['huettenkaese', 150, 150], ['apfel', 120, 120]], steps: ['Apfel in Spalten, Hüttenkäse als Dip.'] },
    { id: 's_hummus', n: 'Gemüsesticks mit Hummus', t: 'snack', e: '🥕', tags: ['veg'], time: 5, ing: [['karotte', 100, 100], ['gurke', 100, 100], ['hummus', 50, 40]], steps: ['Karotten und Gurke in Sticks schneiden.'] },
    { id: 's_quark', n: 'Quark mit Leinsamen & Zimt', t: 'snack', e: '🥄', tags: ['veg'], time: 2, ing: [['quark', 200, 150], ['leinsamen', 10, 10], ['honig', 5, 0]], steps: ['Verrühren, mit Zimt bestreuen.'] },
    { id: 's_edamame', n: 'Edamame mit Meersalz', t: 'snack', e: '🫛', tags: ['veg'], time: 5, ing: [['edamame_tk', 150, 100]], steps: ['3 Min. in der Mikrowelle oder kochendem Wasser, salzen.'] },
  ];

  return { AREAS, ING, RECIPES: R };
})();
