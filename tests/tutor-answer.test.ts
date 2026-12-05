import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TutorAnswer } from "../src/components/tutor-answer";

describe("TutorAnswer", () => {
  it("renders paragraphs, lists and emphasis without interpreting HTML", () => {
    const html = renderToStaticMarkup(createElement(TutorAnswer, {
      text: "Voici les **notions clés**.\n\nEn pratique\n- Définir un objectif\n• Prévoir une activité\n\n3. Vérifier les acquis\n4. Faire un retour\n\n<b>Texte fourni</b>",
      lines: ["Durée de l’étape M3 : 90 min.", "M3 · Construire une séance réalisable · 90 min"],
    }));

    expect(html).toContain("<p>Voici les <strong>notions clés</strong>.</p>");
    expect(html).toContain("<p>En pratique</p><ul><li>Définir un objectif</li><li>Prévoir une activité</li></ul>");
    expect(html).toContain('<ol start="3"><li>Vérifier les acquis</li><li>Faire un retour</li></ol>');
    expect(html).toContain("<p>&lt;b&gt;Texte fourni&lt;/b&gt;</p>");
    expect(html).toContain("<li><strong>M3</strong> · Construire une séance réalisable · <strong>90 min</strong></li>");
    expect(html).toContain("<li>Durée de l’étape M3 : <strong>90 min</strong>.</li>");
  });

  it("keeps embedded hyphens and unpaired markers in plain text", () => {
    const html = renderToStaticMarkup(createElement(TutorAnswer, {
      text: "IFAGE-FDF-N1\nÉtape M3 dure 90 minutes **",
      lines: [],
    }));

    expect(html).toContain("<p>IFAGE-FDF-N1\nÉtape M3 dure <strong>90 minutes</strong> **</p>");
    expect(html).not.toContain("<ul>");
  });
});
