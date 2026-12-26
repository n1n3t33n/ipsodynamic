/** One step of the guided tour: a title and what to try. */
export interface TourStep {
  title: string;
  body: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  { title: "L'île", body: "Elle vit en haut de l'écran. Un clic l'ouvre ; elle se referme seule quand la souris s'en va." },
  { title: "La pilule fermée", body: "L'heure, la musique, un minuteur ou une alerte s'y affichent selon ce qui compte le plus à cet instant." },
  { title: "Les onglets", body: "Ouverte, l'île se change d'onglet à la molette ou d'un balayage. Choisissez et rangez les onglets dans Réglages › Onglets." },
  { title: "Les gestes", body: "Molette sur l'île fermée : volume. Clic du milieu : lecture / pause. Clic droit : menu rapide." },
  { title: "L'étagère", body: "Glissez des fichiers sur l'île pour les garder sous la main, ou copiez-les puis Ctrl+V sur l'île." },
  { title: "Le calme", body: "« Ne pas déranger » (menu du clic droit) coupe alertes et notifications dans la pilule." },
  { title: "À votre goût", body: "Matière, couleur, police, taille, position et mouvements se règlent ici, en direct." },
];

/** Keeps a step index inside the tour. */
export function clampStep(index: number): number {
  return Math.min(Math.max(0, Math.round(index)), TOUR_STEPS.length - 1);
}
