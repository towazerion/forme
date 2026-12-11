// Base d'aliments courants, intégrée à l'app (marche hors ligne).
// Valeurs moyennes pour 100 g (ou 100 ml), ordres de grandeur proches des tables françaises (Ciqual).
// [nom, kcal, protéines, glucides, lipides, portion habituelle (g ou ml), unité si ml]
// Les aliments sont « cuits » quand ils se mangent cuits.
const BASE = [
  // Féculents et céréales
  ['Riz blanc cuit', 130, 2.7, 28, 0.3, 200], ['Riz complet cuit', 125, 2.8, 25, 1, 200], ['Riz basmati cuit', 125, 2.8, 27, 0.4, 200],
  ['Riz cru', 355, 7, 78, 0.7, 80], ['Pâtes cuites', 150, 5.2, 30, 0.9, 250], ['Pâtes complètes cuites', 140, 5.5, 26, 1.2, 250],
  ['Pâtes crues', 355, 12, 72, 1.5, 100], ['Semoule cuite', 115, 4, 23, 0.3, 200], ['Quinoa cuit', 120, 4.4, 21, 1.9, 180],
  ['Boulgour cuit', 105, 3.5, 19, 0.6, 180], ['Pommes de terre vapeur', 80, 2, 17, 0.1, 250], ['Patate douce cuite', 90, 1.6, 20, 0.1, 200],
  ['Frites', 280, 3.5, 35, 14, 150], ['Purée de pommes de terre', 90, 2, 13, 3.5, 200], ['Gnocchis cuits', 150, 3.5, 32, 0.5, 200],
  ['Lentilles cuites', 115, 9, 17, 0.5, 200], ['Pois chiches cuits', 140, 7.5, 19, 2.5, 150], ['Haricots rouges cuits', 115, 8, 15, 0.5, 150],
  ['Flocons d\'avoine', 370, 13, 59, 7, 60], ['Muesli', 365, 9, 62, 7, 60], ['Corn flakes', 375, 7, 84, 0.9, 40], ['Granola', 450, 9, 62, 17, 50],
  ['Céréales chocolatées', 390, 7, 78, 5, 40],
  // Pains et viennoiseries
  ['Baguette', 270, 9, 55, 1.5, 60], ['Pain complet', 245, 9, 44, 3, 60], ['Pain aux céréales', 260, 10, 44, 5, 60],
  ['Pain de mie', 265, 8, 48, 4, 50], ['Pain de mie complet', 250, 9, 42, 4, 50], ['Biscottes', 410, 11, 74, 6, 20],
  ['Tortilla (wrap)', 300, 8, 50, 7, 60], ['Pain à burger', 280, 9, 50, 5, 60], ['Croissant', 410, 8, 45, 21, 60],
  ['Pain au chocolat', 420, 7.5, 47, 22, 65], ['Brioche', 360, 8, 50, 13, 50], ['Crêpe nature', 220, 6, 28, 9, 60],
  // Viandes
  ['Blanc de poulet cuit', 150, 30, 0, 3, 150], ['Cuisse de poulet cuite', 200, 26, 0, 11, 150], ['Poulet rôti avec peau', 220, 25, 0, 13, 150],
  ['Escalope de dinde cuite', 140, 29, 0, 2, 150], ['Steak haché 5 % cuit', 130, 21, 0, 5, 125], ['Steak haché 15 % cuit', 230, 25, 0, 15, 125],
  ['Steak de bœuf cuit', 160, 28, 0, 5, 150], ['Rôti de bœuf', 170, 29, 0, 6, 120], ['Filet mignon de porc cuit', 165, 29, 0, 5, 150],
  ['Côte de porc cuite', 230, 27, 0, 14, 150], ['Jambon blanc', 115, 20, 1, 3.5, 40], ['Jambon cru', 250, 27, 0.5, 16, 30],
  ['Blanc de dinde (tranches)', 105, 21, 1, 1.5, 40], ['Lardons', 270, 16, 0.5, 23, 50], ['Saucisse de Strasbourg', 270, 12, 2, 24, 70],
  ['Chipolata cuite', 290, 15, 1, 25, 80], ['Merguez cuite', 300, 15, 1, 26, 80], ['Saucisson sec', 420, 26, 2, 34, 30],
  ['Nuggets de poulet', 260, 15, 16, 15, 120], ['Cordon bleu', 250, 14, 15, 15, 120],
  // Poissons et œufs
  ['Saumon cuit', 200, 23, 0, 12, 125], ['Saumon fumé', 180, 22, 0.5, 10, 50], ['Thon au naturel (boîte)', 115, 26, 0, 1, 140],
  ['Thon à l\'huile égoutté', 190, 27, 0, 9, 100], ['Cabillaud cuit', 100, 22, 0, 1, 150], ['Colin pané', 200, 12, 17, 9, 120],
  ['Crevettes cuites', 95, 21, 0, 1, 100], ['Sardines à l\'huile', 210, 24, 0, 12, 90], ['Maquereau', 230, 20, 0, 17, 100],
  ['Surimi', 110, 8, 15, 2, 50], ['Œuf entier', 145, 12.5, 0.7, 10, 60], ['Blanc d\'œuf', 50, 11, 0.7, 0.2, 100],
  // Produits laitiers et compléments
  ['Lait demi-écrémé', 46, 3.3, 4.8, 1.6, 250, 'ml'], ['Lait entier', 65, 3.3, 4.8, 3.6, 250, 'ml'], ['Lait écrémé', 34, 3.3, 4.9, 0.1, 250, 'ml'],
  ['Boisson au soja', 40, 3.3, 2, 2, 250, 'ml'], ['Yaourt nature', 60, 4.3, 5, 3, 125], ['Yaourt à la grecque', 120, 5.5, 4, 9.5, 150],
  ['Skyr', 60, 10, 4, 0.2, 150], ['Fromage blanc 3 %', 75, 7, 4, 3, 200], ['Fromage blanc 0 %', 46, 7.5, 4, 0.1, 200],
  ['Petit-suisse', 110, 9, 3.5, 6.5, 60], ['Emmental', 380, 28, 0, 30, 30], ['Comté', 410, 27, 0, 34, 30], ['Camembert', 280, 20, 0.5, 22, 30],
  ['Mozzarella', 250, 18, 1, 19, 60], ['Feta', 270, 15, 1, 23, 30], ['Fromage de chèvre', 290, 18, 1, 24, 30], ['Fromage râpé', 380, 28, 0, 30, 20],
  ['Beurre', 740, 0.7, 0.6, 82, 10], ['Crème fraîche', 300, 2.4, 3, 30, 30], ['Whey (poudre)', 380, 75, 8, 6, 30],
  ['Caséine (poudre)', 360, 80, 5, 2, 30], ['Gainer (poudre)', 390, 20, 68, 4, 100],
  // Fruits
  ['Banane', 90, 1.1, 20, 0.3, 120], ['Pomme', 52, 0.3, 12, 0.2, 150], ['Poire', 55, 0.4, 12, 0.2, 150], ['Orange', 47, 0.9, 9, 0.2, 150],
  ['Clémentine', 47, 0.8, 10, 0.2, 70], ['Kiwi', 60, 1.1, 11, 0.6, 80], ['Raisin', 70, 0.6, 16, 0.2, 125], ['Fraises', 33, 0.7, 6, 0.3, 150],
  ['Ananas', 50, 0.5, 11, 0.1, 150], ['Mangue', 65, 0.6, 14, 0.3, 150], ['Avocat', 200, 2, 1, 20, 120], ['Compote', 70, 0.3, 16, 0.1, 100],
  ['Raisins secs', 300, 3, 66, 0.5, 30], ['Dattes', 290, 2.5, 66, 0.4, 30], ['Abricots secs', 240, 3.5, 53, 0.5, 30],
  // Légumes
  ['Haricots verts', 30, 2, 4, 0.2, 150], ['Brocoli', 30, 2.8, 2.5, 0.4, 150], ['Carottes', 35, 0.8, 7, 0.2, 100], ['Tomate', 20, 0.8, 3, 0.2, 120],
  ['Courgette', 18, 1.2, 2, 0.3, 150], ['Salade verte', 15, 1.3, 1.7, 0.2, 50], ['Épinards', 25, 3, 1.4, 0.5, 150], ['Champignons', 25, 3, 1, 0.3, 100],
  ['Maïs', 110, 3, 20, 1.5, 100], ['Petits pois', 70, 5, 10, 0.4, 150], ['Ratatouille', 60, 1.2, 6, 3.5, 200], ['Concombre', 13, 0.6, 2, 0.1, 100],
  ['Poivron', 30, 1, 5, 0.3, 100], ['Oignon', 35, 1.2, 7, 0.2, 50], ['Soupe de légumes', 35, 1, 5, 1, 300, 'ml'],
  // Oléagineux, matières grasses, sauces
  ['Amandes', 600, 21, 8, 52, 30], ['Noix', 690, 15, 7, 65, 30], ['Noix de cajou', 590, 18, 27, 46, 30], ['Cacahuètes', 600, 25, 10, 50, 30],
  ['Pistaches', 600, 21, 17, 46, 30], ['Noisettes', 650, 15, 6, 62, 30], ['Beurre de cacahuète', 600, 25, 14, 50, 32],
  ['Huile d\'olive', 900, 0, 0, 100, 10], ['Huile de colza', 900, 0, 0, 100, 10], ['Mayonnaise', 700, 1.5, 2, 77, 15],
  ['Ketchup', 110, 1.5, 24, 0.2, 15], ['Pesto', 450, 5, 6, 45, 20], ['Sauce tomate', 50, 1.5, 7, 1.5, 100], ['Vinaigrette', 450, 0.5, 4, 48, 15],
  // Sucré
  ['Chocolat noir 70 %', 570, 8, 33, 42, 20], ['Chocolat au lait', 540, 7, 57, 31, 20], ['Pâte à tartiner noisette', 540, 6, 57, 31, 20],
  ['Confiture', 250, 0.4, 60, 0.1, 20], ['Miel', 320, 0.4, 80, 0, 15], ['Sucre', 400, 0, 100, 0, 5], ['Petit-beurre', 440, 7, 74, 12, 25],
  ['Cookie', 480, 5, 65, 22, 25], ['Barre de céréales', 400, 6, 70, 10, 25], ['Barre protéinée', 370, 33, 35, 12, 60],
  ['Glace à la vanille', 200, 3.5, 24, 10, 100], ['Riz au lait', 120, 3.3, 20, 3, 125], ['Crème dessert', 120, 3, 20, 3, 125],
  // Plats
  ['Pizza margherita', 250, 11, 30, 9, 250], ['Lasagnes', 150, 8, 13, 7, 300], ['Hachis parmentier', 130, 7, 11, 6.5, 300],
  ['Quiche lorraine', 270, 9, 18, 18, 150], ['Couscous au poulet', 130, 9, 14, 4, 350], ['Chili con carne', 110, 8, 10, 4, 300],
  ['Pâtes bolognaise', 150, 7, 20, 4.5, 350], ['Pâtes carbonara', 190, 8, 20, 9, 350], ['Riz cantonais', 160, 5, 25, 4.5, 300],
  ['Poulet curry et riz', 140, 9, 18, 3.5, 350], ['Salade César', 150, 9, 6, 10, 300], ['Taboulé', 160, 3.5, 22, 6, 200],
  ['Burger classique', 250, 13, 25, 11, 220], ['Croque-monsieur', 250, 13, 22, 12, 150], ['Wrap au poulet', 230, 12, 25, 9, 200],
  ['Kebab', 230, 12, 22, 11, 350], ['Sushis', 160, 6, 28, 2, 300], ['Omelette nature', 150, 11, 0.5, 11.5, 150],
  // Boissons
  ['Jus d\'orange', 45, 0.7, 9.5, 0.1, 250, 'ml'], ['Jus de pomme', 45, 0, 11, 0, 250, 'ml'], ['Soda (cola)', 42, 0, 10.6, 0, 330, 'ml'],
  ['Smoothie', 55, 0.6, 12, 0.3, 250, 'ml'], ['Chocolat chaud', 85, 3.5, 11, 3, 250, 'ml'], ['Bière', 43, 0.4, 3.5, 0, 330, 'ml'],
  ['Vin rouge', 85, 0.1, 2.6, 0, 150, 'ml'],
];
