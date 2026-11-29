/**
 * Fiches détaillées des coffrets de Noël (affichées dans la fenêtre qui s'ouvre au clic).
 * Séparées de noel.json pour ne pas toucher aux réglages de vente (dates, stock, prix).
 */
export const noelDetails: Record<string, { description: string; contentsTitle: string; contents: string[] }> = {
  "kit-chocolat-chaud": {
    description: "Tout ce qu'il faut pour préparer un chocolat chaud gourmand à l'orange, couronné de pop-corn au caramel.",
    contentsTitle: "Ce que contient la box",
    contents: [
      "Un mug de 44 cl",
      "Une fiche recette fabriquée artisanalement",
      "De la cassonade et de la poudre de vanille maison",
      "Du chocolat noir Valrhona",
      "Des zestes d’orange déshydratés",
      "Du pop-corn au caramel",
    ],
  },
  "duo-pain-epices": {
    description: "Un mini pain d’épices et des biscuits de Noël, présentés dans un coffret kraft noué d’un ruban vert. À offrir ou à partager.",
    contentsTitle: "Ce que contient le coffret",
    contents: ["Un mini pain d’épices", "Des biscuits de Noël"],
  },
};
